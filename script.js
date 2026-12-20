const $ = (selector) => document.querySelector(selector);
const OCC = {
  "Christmas": {l:"a Christmas message", b:"Warm wishes for the season", p:"#f7eddb", s:"#b3262e", i:"🎄", template:"Wishing you a warm and joyful Christmas filled with love, peace and beautiful moments."},
  "New Year": {l:"a New Year message", b:"Fresh starts and big hopes", p:"#eaf0f8", s:"#2c5aa0", i:"🎆", template:"May the new year bring you courage, happiness and the chance to begin again."},
  "Love": {l:"a love letter", b:"Tell them how you feel", p:"#fbe6ea", s:"#c2185b", i:"❤️", template:"You mean more to me than words can easily explain."},
  "Thank you": {l:"a thank-you note", b:"Show your gratitude", p:"#eaf5e4", s:"#3a7d44", i:"🙏", template:"I just wanted to take a moment to say how grateful I am for you."},
  "Friendship": {l:"a friendship letter", b:"Celebrate your people", p:"#fff2d2", s:"#d98a1c", i:"🤝", template:"I am so grateful to share life's moments with a friend like you."},
  "Sorry": {l:"an apology", b:"Make things right", p:"#ece8f3", s:"#6a4c93", i:"🕊️", template:"I have been thinking about what happened, and I want to say this from my heart."}
};
const GIFTS = {
  flowers:{emoji:"💐",name:"A bunch of flowers"},
  book:{emoji:"📚",name:"A good book"},
  sweets:{emoji:"🍫",name:"A box of treats"},
  plush:{emoji:"🧸",name:"A cuddly friend"}
};
const REGION_NAMES = new Intl.DisplayNames(["en"],{type:"region"});
const COUNTRY_NAMES = {AC:"Ascension Island",TA:"Tristan da Cunha",XK:"Kosovo"};
const COUNTRIES = COUNTRY_CALLING_CODES.map(({region,code})=>({
  region,
  code,
  name:COUNTRY_NAMES[region]||REGION_NAMES.of(region)
})).sort((a,b)=>a.name.localeCompare(b.name,"en"));

const STORAGE = {
  users:"dearyou-users-v2",
  session:"dearyou-session-v2",
  letters:"dearyou-letters-v1",
  theme:"dy-theme"
};
const views=["auth","home","history","compose","sent"];
let users=[], me=null, cur="Christmas", data=null, typing=null, draftTimer=null, currentFilter="all";

const countrySelect=$("#c-country");
COUNTRIES.forEach((country)=>{
  const option=document.createElement("option");
  option.value=country.region;
  option.textContent=`${country.name} (+${country.code})`;
  countrySelect.appendChild(option);
});

function show(view) {
  views.forEach((name) => $("#v-"+name).classList.toggle("on", name===view));
  $("#logout").hidden=!me;
  $("#historyBtn").hidden=!me;
  scrollTo(0,0);
}

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
async function digest(text) {
  const bytes=await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b)=>b.toString(16).padStart(2,"0")).join("");
}

// Theme
const root=document.documentElement, themeButton=$("#theme");
function setTheme(mode, persist=true) {
  root.dataset.theme=mode;
  themeButton.textContent=mode==="dark"?"☀️":"🌙";
  themeButton.setAttribute("aria-label",mode==="dark"?"Switch to light mode":"Switch to dark mode");
  if(persist) localStorage.setItem(STORAGE.theme,mode);
}
const savedTheme=localStorage.getItem(STORAGE.theme);
setTheme(savedTheme==="dark"?"dark":"light",false);
themeButton.onclick=()=>setTheme(root.dataset.theme==="dark"?"light":"dark");

// Snow and parallax
const snow=$("#snow");
for(let i=0;i<40;i++){
  const flake=document.createElement("i"), size=2+Math.random()*4;
  flake.style.cssText=`left:${Math.random()*100}%;width:${size}px;height:${size}px;animation-duration:${6+Math.random()*8}s;animation-delay:-${Math.random()*10}s`;
  snow.appendChild(flake);
}
const layers=[...document.querySelectorAll(".layer")];
let px=0, py=0;
function parallax(){
  const sy=scrollY;
  layers.forEach((layer)=>{
    const depth=+layer.dataset.d;
    layer.style.transform=`translate3d(${px*depth*-36}px,${py*depth*-28+sy*depth*.12}px,${depth*40}px) rotateY(${px*depth*4}deg) rotateX(${py*depth*-3}deg)`;
  });
}
addEventListener("pointermove",(event)=>{
  px=event.clientX/innerWidth-.5;
  py=event.clientY/innerHeight-.5;
  parallax();
});
addEventListener("scroll",parallax,{passive:true});
parallax();

// Accounts
users=load(STORAGE.users,[]);
const savedSession=load(STORAGE.session,null);
if(savedSession) me=users.find((user)=>user.m===savedSession.m) ? savedSession : null;
function enter(){
  $("#hello").textContent=me.n;
  ["#su-name","#su-mail","#su-pass","#li-mail","#li-pass"].forEach((selector)=>$(selector).value="");
  $("#amsg").textContent="";
  show("home");
}
function tab(active){
  $("#t-up").setAttribute("aria-selected",active);
  $("#t-in").setAttribute("aria-selected",!active);
  $("#f-up").hidden=!active;
  $("#f-in").hidden=active;
  $("#amsg").textContent="";
}
$("#t-up").onclick=()=>tab(true);
$("#t-in").onclick=()=>tab(false);
$("#f-up").onsubmit=async (event)=>{
  event.preventDefault();
  const name=$("#su-name").value.trim(), mail=$("#su-mail").value.trim().toLowerCase(), password=$("#su-pass").value, message=$("#amsg");
  if(name.length<2) return message.textContent="Enter a username with at least 2 characters.";
  if(!/^[^\s@]+@gmail\.com$/i.test(mail)) return message.textContent="Enter a valid Gmail address.";
  if(password.length<6) return message.textContent="Use a password with at least 6 characters.";
  if(users.some((user)=>user.m===mail)) return message.textContent="That Gmail already has an account. Log in instead.";
  const user={n:name,m:mail,p:await digest(password)};
  users.push(user);
  save(STORAGE.users,users);
  me={n:name,m:mail};
  save(STORAGE.session,me);
  enter();
};
$("#f-in").onsubmit=async (event)=>{
  event.preventDefault();
  const mail=$("#li-mail").value.trim().toLowerCase(), password=$("#li-pass").value;
  const passwordHash=await digest(password);
  const user=users.find((candidate)=>candidate.m===mail && candidate.p===passwordHash);
  if(!user) return $("#amsg").textContent="Gmail or password is incorrect.";
  me={n:user.n,m:user.m};
  save(STORAGE.session,me);
  enter();
};
$("#logout").onclick=()=>{
  me=null;
  localStorage.removeItem(STORAGE.session);
  show("auth");
};

// Home
const grid=$("#grid");
Object.keys(OCC).forEach((key)=>{
  const occasion=OCC[key], button=document.createElement("button");
  button.type="button";
  button.className="oc";
  button.style.setProperty("--c",occasion.s);
  button.innerHTML=`<span class="i">${occasion.i}</span><b>Send ${occasion.l}</b><span>${occasion.b}</span>`;
  button.onclick=()=>start(key);
  grid.appendChild(button);
});

// Letter composition
function getDraft() {
  return load(STORAGE.letters,[]).find((letter)=>letter.owner===me?.m && letter.status==="draft" && letter.occasion===cur);
}
function getPhoneDetails(rawValue=$("#c-phone").value,countryRegion=countrySelect.value){
  const raw=rawValue.trim(), enteredDigits=raw.replace(/\D/g,"");
  if(!raw) return {number:"",error:""};
  const country=COUNTRIES.find((item)=>item.region===countryRegion);
  if(!country) return {number:"",error:"Choose their country before entering a WhatsApp number."};
  let nationalNumber=enteredDigits;
  if(raw.startsWith("+")){
    if(!enteredDigits.startsWith(country.code)) return {number:"",error:"The phone number's country code does not match the selected country."};
    nationalNumber=enteredDigits.slice(country.code.length);
  }
  const trunkPrefix=COUNTRY_NATIONAL_PREFIXES[country.region]||"";
  if(trunkPrefix&&nationalNumber.startsWith(trunkPrefix)) nationalNumber=nationalNumber.slice(trunkPrefix.length);
  return {number:country.code+nationalNumber,error:""};
}
function start(key, letterId=null) {
  cur=key;
  $("#ctitle").textContent="Write "+OCC[key].l;
  $("#c-template").value=OCC[key].template;
  ["#c-to","#c-phone","#c-mail","#c-msg","#c-password"].forEach((selector)=>$(selector).value="");
  countrySelect.value="";
  $("#c-from").value=me.n;
  $("#c-expiry").value="0";
  $("#cerr").textContent="";
  const existing=letterId ? load(STORAGE.letters,[]).find((letter)=>letter.id===letterId) : getDraft();
  if(existing) {
    $("#c-to").value=existing.to||""; $("#c-from").value=existing.from||me.n;
    $("#c-mail").value=existing.email||"";
    $("#c-msg").value=existing.message||""; $("#c-template").value=existing.template||"";
    $("#c-gift").value=existing.gift?.type||"";
    $("#c-custom-gift").value=existing.gift?.type==="custom"?existing.gift.name:"";
    $("#c-gift-note").value=existing.gift?.note||"";
    $("#c-expiry").value=String(existing.expiryDays||0); $("#c-password").value="";
    if(existing.country){
      countrySelect.value=existing.country;
      $("#c-phone").value=existing.localPhone||"";
    }else if(existing.phone){
      const oldDigits=String(existing.phone).replace(/\D/g,"");
      const oldCountry=[...COUNTRIES].sort((a,b)=>b.code.length-a.code.length)
        .find((country)=>oldDigits.startsWith(country.code));
      if(oldCountry){
        countrySelect.value=oldCountry.region;
        const nationalNumber=oldDigits.slice(oldCountry.code.length);
        const trunkPrefix=COUNTRY_NATIONAL_PREFIXES[oldCountry.region]||"";
        $("#c-phone").value=trunkPrefix&&nationalNumber.startsWith(trunkPrefix)
          ? nationalNumber.slice(trunkPrefix.length)
          : nationalNumber;
      }else $("#c-phone").value=oldDigits;
    }
  }
  $("#customGiftRow").hidden=$("#c-gift").value!=="custom";
  show("compose");
}
$("#back1").onclick=()=>show("home");
$("#historyBtn").onclick=()=>showHistory();
$("#backHistory").onclick=()=>show("home");
["#c-to","#c-from","#c-template","#c-phone","#c-mail","#c-msg","#c-expiry","#c-password","#c-gift","#c-custom-gift","#c-gift-note","#c-country"].forEach((selector)=>{
  $(selector).addEventListener("input",queueDraft);
  $(selector).addEventListener("change",queueDraft);
});
$("#c-gift").addEventListener("change",()=>{
  $("#customGiftRow").hidden=$("#c-gift").value!=="custom";
  queueDraft();
});
function queueDraft(){
  clearTimeout(draftTimer);
  $("#draftStatus").textContent="Saving...";
  draftTimer=setTimeout(saveDraft,500);
}
function selectedGift(){
  const type=$("#c-gift").value;
  if(!type) return null;
  const name=type==="custom"?$("#c-custom-gift").value.trim():GIFTS[type].name;
  if(!name) return null;
  return {type,name,emoji:type==="custom"?"🎁":GIFTS[type].emoji,note:$("#c-gift-note").value.trim()};
}
function saveDraft(){
  if(!me) return;
  const message=$("#c-msg").value.trim();
  if(!message) { $("#draftStatus").textContent=""; return; }
  const letters=load(STORAGE.letters,[]);
  const existing=letters.find((letter)=>letter.owner===me.m && letter.status==="draft" && letter.occasion===cur);
  const draft={
    id:existing?.id||crypto.randomUUID(), owner:me.m, ownerName:me.n, status:"draft", occasion:cur,
    to:$("#c-to").value.trim(), from:$("#c-from").value.trim()||me.n,
    template:$("#c-template").value.trim(), phone:getPhoneDetails().number||$("#c-phone").value.replace(/\D/g,""),
    country:countrySelect.value, localPhone:$("#c-phone").value.trim(),
    email:$("#c-mail").value.trim(), message, gift:selectedGift(), expiryDays:+$("#c-expiry").value,
    updatedAt:Date.now()
  };
  if(existing) Object.assign(existing,draft); else letters.unshift(draft);
  save(STORAGE.letters,letters);
  $("#draftStatus").textContent="Draft saved";
}

function textPayload(){
  const to=$("#c-to").value.trim(), from=$("#c-from").value.trim()||me.n, message=$("#c-msg").value.trim();
  return "Dear "+to+",\n\n"+(message||$("#c-template").value.trim())+"\n\nWith love,\n"+from;
}
$("#preview").onclick=()=>{
  const to=$("#c-to").value.trim(), message=$("#c-msg").value.trim();
  if(!to) return $("#cerr").textContent="Enter who the letter is for.";
  if(!message) return $("#cerr").textContent="Write your letter before previewing.";
  if($("#c-gift").value==="custom"&&!$("#c-custom-gift").value.trim()) return $("#cerr").textContent="Add a name for your gift idea.";
  const from=$("#c-from").value.trim()||me.n;
  const gift=selectedGift();
  const letter={occasion:cur,to,from,text:textPayload(),gift,expiresAt:+$("#c-expiry").value ? Date.now()+(+$("#c-expiry").value)*86400000 : null};
  data={text:textPayload(),gift,link:createLetterLink(letter)};
  const occasion=OCC[cur];
  $("#stage").style.setProperty("--paper",occasion.p);
  $("#stage").style.setProperty("--seal",occasion.s);
  $("#sealIcon").textContent=occasion.i;
  $("#envTo").textContent="To: "+to;
  show("sent");
  reset();
};

function bytesToBase64(bytes){
  let binary="";
  bytes.forEach((byte)=>binary+=String.fromCharCode(byte));
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function base64ToBytes(value){
  const base64=value.replace(/-/g,"+").replace(/_/g,"/");
  const binary=atob(base64);
  return Uint8Array.from(binary,(character)=>character.charCodeAt(0));
}
async function encryptPayload(payload,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:100000,hash:"SHA-256"},keyMaterial,{name:"AES-GCM",length:256},false,["encrypt"]);
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(payload)));
  return {encrypted:bytesToBase64(new Uint8Array(encrypted)),salt:bytesToBase64(salt),iv:bytesToBase64(iv)};
}
async function decryptPayload(payload,password){
  const keyMaterial=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:base64ToBytes(payload.salt),iterations:100000,hash:"SHA-256"},keyMaterial,{name:"AES-GCM",length:256},false,["decrypt"]);
  const decrypted=await crypto.subtle.decrypt({name:"AES-GCM",iv:base64ToBytes(payload.iv)},key,base64ToBytes(payload.encrypted));
  return JSON.parse(new TextDecoder().decode(decrypted));
}
function createLetterLink(payload){
  const url=new URL(location.href);
  url.hash="letter="+bytesToBase64(new TextEncoder().encode(JSON.stringify(payload)));
  return url.href;
}

$("#f-c").onsubmit=async (event)=>{
  event.preventDefault();
  const to=$("#c-to").value.trim(), from=$("#c-from").value.trim()||me.n, message=$("#c-msg").value.trim();
  const phoneInput=$("#c-phone").value, phoneDetails=getPhoneDetails(), phone=phoneDetails.number;
  const email=$("#c-mail").value.trim(), err=$("#cerr"), password=$("#c-password").value;
  if(!to) return err.textContent="Enter who the letter is for.";
  if(!message) return err.textContent="Write your letter in the white space first.";
  if(phoneInput.trim()&&phoneDetails.error) return err.textContent=phoneDetails.error;
  const validPhone=phone.length>=8&&phone.length<=15, validEmail=/^\S+@\S+\.\S+$/.test(email);
  if(phoneInput.trim()&&!validPhone) return err.textContent="Enter a valid phone number with 8 to 15 digits.";
  if(!validPhone&&!validEmail) return err.textContent="Add their WhatsApp number (with country code) or their email.";
  if($("#c-gift").value==="custom"&&!$("#c-custom-gift").value.trim()) return err.textContent="Add a name for your gift idea.";
  err.textContent="";
  saveDraft();
  const letters=load(STORAGE.letters,[]);
  let draft=letters.find((letter)=>letter.owner===me.m && letter.status==="draft" && letter.occasion===cur);
  const letterPayload={
    occasion:cur, to, from, text:"Dear "+to+",\n\n"+message+"\n\nWith love,\n"+from,
    gift:selectedGift(),
    expiresAt:+$("#c-expiry").value ? Date.now()+(+$("#c-expiry").value)*86400000 : null
  };
  let payload=letterPayload;
  if(password) payload={protected:true, encrypted:await encryptPayload(letterPayload,password)};
  data={text:letterPayload.text,gift:letterPayload.gift,link:createLetterLink(payload),phone,email};
  if(draft) {
    draft.status="sent"; draft.sentAt=Date.now(); draft.link=data.link; draft.gift=letterPayload.gift; draft.phone=phone; draft.country=countrySelect.value;
  } else {
    letters.unshift({id:crypto.randomUUID(),owner:me.m,ownerName:me.n,status:"sent",occasion:cur,to,from,phone,country:countrySelect.value,email,message,gift:letterPayload.gift,link:data.link,sentAt:Date.now(),expiryDays:+$("#c-expiry").value});
  }
  save(STORAGE.letters,letters);
  const occasion=OCC[cur];
  $("#stage").style.setProperty("--paper",occasion.p);
  $("#stage").style.setProperty("--seal",occasion.s);
  $("#sealIcon").textContent=occasion.i;
  $("#envTo").textContent="To: "+to;
  $("#wa").hidden=!validPhone;
  if(validPhone) $("#wa").href="https://wa.me/"+phone+"?text="+encodeURIComponent("Hi "+to+", "+from+" sent you a letter: "+data.link);
  $("#emailbtn").hidden=!validEmail;
  $("#emailbtn").dataset.to=email;
  show("sent");
  reset();
  if(validPhone) {
    const opened=window.open($("#wa").href,"_blank","noopener");
    $("#note").textContent=opened?"WhatsApp opened with your letter. Tap send there.":"Tap the green button to send on WhatsApp.";
  } else $("#note").textContent="Your private letter link is ready.";
};

// Sent view
function reset(){
  clearInterval(typing);
  const envelope=$("#env");
  envelope.style.display="block"; envelope.style.opacity=1; envelope.style.filter="none";
  $("#hint").style.display=""; $("#paper").classList.remove("on"); $("#paper").textContent="";
  $("#giftReveal").hidden=true;
  $("#giftEmoji").textContent=""; $("#giftName").textContent=""; $("#giftNote").textContent="";
  $("#disp").setAttribute("scale",0);
}
function openEnv(){
  const envelope=$("#env"), displacement=$("#disp"), turbulence=$("#turb");
  if(matchMedia("(prefers-reduced-motion:reduce)").matches) return reveal();
  envelope.style.filter="url(#liquid)";
  let started=null;
  function step(timestamp){
    if(!started) started=timestamp;
    const progress=Math.min((timestamp-started)/900,1);
    displacement.setAttribute("scale",progress*110);
    turbulence.setAttribute("baseFrequency",(0.01+progress*0.03)+" "+(0.02+progress*0.025));
    envelope.style.opacity=1-progress*progress;
    if(progress<1) requestAnimationFrame(step); else reveal();
  }
  requestAnimationFrame(step);
}

function reveal(){
  $("#env").style.display="none";
  $("#hint").style.display="none";
  const paper=$("#paper");
  paper.classList.add("on");
  paper.textContent="";
  let index=0;
  typing=setInterval(()=>{
    paper.textContent=data.text.slice(0,++index);
    if(index>=data.text.length) clearInterval(typing);
  },24);
  if(data.gift){
    $("#giftReveal").hidden=false;
    $("#giftEmoji").textContent=data.gift.emoji;
    $("#giftName").textContent=data.gift.name;
    $("#giftNote").textContent=data.gift.note||"";
  }
  const stage=$("#stage"), colors=["#e6bf6a","#fff","#b3262e","#3a7d44"];
  for(let i=0;i<34;i++){
    const spark=document.createElement("i");
    spark.className="spark";
    spark.style.cssText=`left:${Math.random()*100}%;background:${colors[i%4]};animation-delay:${Math.random()*.8}s`;
    stage.appendChild(spark);
    setTimeout(()=>spark.remove(),3600);
  }
}

$("#env").onclick=openEnv;
$("#replay").onclick=reset;
$("#another").onclick=()=>{
  if(!me) return show("auth");
  start(cur);
};
$("#home").onclick=()=>show("home");
$("#emailbtn").onclick=(event)=>{
  const email=event.currentTarget.dataset.to;
  const subject=encodeURIComponent("A letter for you");
  const body=encodeURIComponent(data.text+"\n\nOpen the letter: "+data.link);
  location.href=`mailto:${email}?subject=${subject}&body=${body}`;
};
$("#copy").onclick=async ()=>{
  try {
    await navigator.clipboard.writeText(data.link);
    $("#note").textContent="Letter link copied.";
  } catch {
    $("#note").textContent="Could not copy automatically. Use the address bar link.";
  }
};
$("#share").onclick=async ()=>{
  const shareData={title:"A letter for you",text:"I sent you a letter.",url:data.link};
  if(navigator.share) {
    try { await navigator.share(shareData); } catch {}
  } else {
    try {
      await navigator.clipboard.writeText(data.link);
      $("#note").textContent="Sharing is not supported here, so the letter link was copied.";
    } catch {
      $("#note").textContent="Copy this letter link: "+data.link;
    }
  }
};

function showHistory(){
  show("history");
  renderHistory();
}
function renderHistory(){
  const letters=load(STORAGE.letters,[]).filter((letter)=>letter.owner===me?.m);
  const filtered=letters.filter((letter)=>currentFilter==="all"||letter.status===currentFilter);
  const list=$("#historyList");
  list.innerHTML="";
  if(!filtered.length){
    list.innerHTML=`<div class="empty"><span>✉️</span><h3>No letters here yet</h3><p>Your drafts and sent letters will appear here.</p></div>`;
    return;
  }
  filtered.forEach((letter)=>{
    const card=document.createElement("article");
    card.className="history-card";
    const occasion=OCC[letter.occasion]||OCC.Christmas;
    const date=new Date(letter.sentAt||letter.updatedAt||Date.now()).toLocaleDateString();
    card.innerHTML=`<span class="history-icon">${occasion.i}</span><div><b>${letter.status==="draft"?"Draft":"Letter"} for ${letter.to||"someone special"}</b><small>${occasion.l.replace(/^a /,"")} • ${date}${letter.gift?" • Gift idea included":""}</small></div><div class="history-actions"></div>`;
    const actions=card.querySelector(".history-actions");
    const open=document.createElement("button");
    open.textContent=letter.status==="draft"?"Continue":"View";
    open.onclick=()=>{
      if(letter.status==="draft") start(letter.occasion,letter.id);
      else if(letter.link){
        location.hash=letter.link.split("#")[1]||"";
      }
    };
    actions.appendChild(open);
    if(letter.status==="draft"){
      const remove=document.createElement("button");
      remove.textContent="Delete";
      remove.onclick=()=>{
        const remaining=load(STORAGE.letters,[]).filter((item)=>item.id!==letter.id);
        save(STORAGE.letters,remaining);
        renderHistory();
      };
      actions.appendChild(remove);
    }
    list.appendChild(card);
  });
}
document.querySelectorAll(".history-tabs button").forEach((button)=>{
  button.onclick=()=>{
    document.querySelectorAll(".history-tabs button").forEach((item)=>item.classList.remove("active"));
    button.classList.add("active");
    currentFilter=button.dataset.filter;
    renderHistory();
  };
});

async function readLetterFromHash(){
  if(!location.hash.startsWith("#letter=")) return false;
  try {
    const payload=JSON.parse(new TextDecoder().decode(base64ToBytes(location.hash.slice(8))));
    let letter=payload;
    if(payload.protected){
      const password=prompt("This letter is protected. Enter the password:");
      if(password===null) return true;
      try { letter=await decryptPayload(payload.encrypted,password); }
      catch { alert("That password is incorrect."); return true; }
    }
    if(letter.expiresAt && Date.now()>letter.expiresAt){
      alert("This letter has expired.");
      history.replaceState(null,"",location.pathname);
      show(me?"home":"auth");
      return true;
    }
    data={text:letter.text,gift:letter.gift||null};
    const occasion=OCC[letter.occasion]||OCC.Christmas;
    $("#stage").style.setProperty("--paper",occasion.p);
    $("#stage").style.setProperty("--seal",occasion.s);
    $("#sealIcon").textContent=occasion.i;
    $("#envTo").textContent="To: "+letter.to;
    $("#wa").hidden=true; $("#emailbtn").hidden=true; $("#share").hidden=true;
    $("#copy").hidden=true; $("#replay").hidden=false;
    show("sent");
    reset();
    return true;
  } catch {
    alert("This letter link is invalid.");
    history.replaceState(null,"",location.pathname);
    show(me?"home":"auth");
    return true;
  }
}

readLetterFromHash().then((opened)=>{
  if(!opened) show(me?"home":"auth");
});
addEventListener("hashchange",()=>readLetterFromHash());
