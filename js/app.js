/* Bekal Ramadhan — app logic. MIT License. */
{
/* ---------- storage & Google Drive sync ---------- */
const CFG=window.BEKAL_CONFIG||{};
const KEY="bekalRamadhan.v1",JKEY=KEY+".j",SEEN=KEY+".seen",GKEY=KEY+".google";
const DEF=()=>({lang:"id",off:0,cur:"Rp",defAmt:10000,days:{},fast:{},qd:{owe:0,paid:0},sed:[],del:[],q:{t:1,by:"ram",log:{}},nick:"",t:0,hide:{},custom:[],tw:{}});
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
const parse=(r,d)=>{try{return r?JSON.parse(r):d}catch(e){return d}};
let GUSER=parse(lsGet(GKEY),null);              /* {sub,name,email} of the remembered Google account */
let MODE=GUSER?"cloud":"local";
const ck=()=>MODE==="cloud"&&GUSER?":g:"+GUSER.sub:"";
let S=Object.assign(DEF(),parse(lsGet(KEY+ck()),{}));
let J=parse(lsGet(JKEY+ck()),{});
if(!lsGet(KEY)&&!GUSER&&/^en/i.test(navigator.language||""))S.lang="en";
let TOKEN=null,TEXP=0,FILEID=null,REMOTE_MT=null,SYNC=GUSER?"auth":"",FORCE=false,canMigrate=false;
const save=()=>{S.t=Date.now();lsSet(KEY+ck(),JSON.stringify(S));queueSync()};
const saveJ=k=>{lsSet(JKEY+ck(),JSON.stringify(J));queueSync()};
/* helpers */
const t=k=>I[S.lang][k];
const L=o=>o[S.lang]||o.id;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fill=(s,o)=>s.replace(/\{(\w+)\}/g,(_,k)=>o[k]);
function setSync(s){SYNC=s;renderAcct()}

/* Drive REST helpers: one JSON file in the hidden appDataFolder */
const FILE="bekal-ramadhan.json",DRIVE="https://www.googleapis.com/drive/v3/files",UPLOAD="https://www.googleapis.com/upload/drive/v3/files";
const hasToken=()=>TOKEN&&Date.now()<TEXP-60000;
async function api(url,opt={}){if(!hasToken())throw{code:"auth"};
  const r=await fetch(url,Object.assign({},opt,{headers:Object.assign({},opt.headers||{},{Authorization:"Bearer "+TOKEN})}));
  if(r.status===401){TOKEN=null;throw{code:"auth"}}if(!r.ok)throw{code:"http",status:r.status};return r}
async function findFile(){const q=encodeURIComponent("name='"+FILE+"'");const r=await api(DRIVE+"?spaces=appDataFolder&pageSize=10&fields=files(id,modifiedTime)&q="+q);const j=await r.json();return(j.files&&j.files[0])||null}
async function writeFile(body){const data=JSON.stringify(body);
  if(FILEID){const r=await api(UPLOAD+"/"+FILEID+"?uploadType=media&fields=id,modifiedTime",{method:"PATCH",headers:{"Content-Type":"application/json"},body:data});return r.json()}
  const b="bekal"+Date.now(),meta={name:FILE,parents:["appDataFolder"],mimeType:"application/json"};
  const mp="--"+b+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(meta)+"\r\n--"+b+"\r\nContent-Type: application/json\r\n\r\n"+data+"\r\n--"+b+"--";
  const r=await api(UPLOAD+"?uploadType=multipart&fields=id,modifiedTime",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+b},body:mp});const j=await r.json();FILEID=j.id;return j}

/* merge remote into local: newer settings win, days/fasts/logs are combined, journal entries by their own timestamp */
function merge(rs,rj){let changed=false;
  for(const k in(rj||{})){const a=J[k],b=rj[k];if(b&&(!a||(b.t||0)>(a.t||0))){J[k]=b;changed=true}}
  if(rs){const newer=(rs.t||0)>(S.t||0),base=newer?rs:S,other=newer?S:rs;
    const m=Object.assign(DEF(),base);
    m.days=Object.assign({},other.days,base.days);m.tw=Object.assign({},other.tw,base.tw);m.fast=Object.assign({},other.fast,base.fast);
    m.del=[...new Set([...(base.del||[]),...(other.del||[])])];const dl=new Set(m.del);
    const seen=new Set((base.sed||[]).map(x=>x.t));m.sed=[...(base.sed||[]),...(other.sed||[]).filter(x=>!seen.has(x.t))].filter(x=>!dl.has(x.t));
    m.q=Object.assign({},base.q,{log:Object.assign({},other.q&&other.q.log,base.q&&base.q.log)});
    if(JSON.stringify(m)!==JSON.stringify(S)){S=m;changed=true}}
  return changed}

let syT,syBusy=false,syAgain=false,dirty=false;
function queueSync(){if(MODE!=="cloud")return;dirty=true;clearTimeout(syT);syT=setTimeout(syncNow,2000)}
async function syncNow(){if(MODE!=="cloud")return;if(syBusy){syAgain=true;return}
  if(!hasToken()){setSync("auth");return}
  syBusy=true;setSync("saving");
  try{
    if(!FILEID){const f=await findFile();if(f){FILEID=f.id}else dirty=true}
    if(FILEID&&!FORCE){const meta=await(await api(DRIVE+"/"+FILEID+"?fields=modifiedTime")).json();
      if(meta.modifiedTime!==REMOTE_MT){const rem=await(await api(DRIVE+"/"+FILEID+"?alt=media")).json();REMOTE_MT=meta.modifiedTime;
        if(merge(rem.s,rem.j)){lsSet(KEY+ck(),JSON.stringify(S));lsSet(JKEY+ck(),JSON.stringify(J));build();renderAll();dirty=true}}}
    if(dirty||FORCE){const r=await writeFile({app:"bekal-ramadhan",v:1,t:Date.now(),s:S,j:J});REMOTE_MT=r.modifiedTime;dirty=false;FORCE=false}
    setSync("ok")
  }catch(e){setSync(e&&e.code==="auth"?"auth":"err")}
  syBusy=false;if(syAgain){syAgain=false;syncNow()}}
addEventListener("focus",()=>{if(MODE==="cloud"&&hasToken())syncNow()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&MODE==="cloud"&&dirty&&hasToken()){clearTimeout(syT);syncNow()}});

/* ---------- dates ---------- */
const pad=n=>String(n).padStart(2,"0");
const keyOf=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const fromKey=k=>{const[a,b,c]=k.split("-").map(Number);return new Date(a,b-1,c,12)};
const add=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);
const today=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate(),12)};
const diff=(a,b)=>Math.round((b-a)/864e5);
let HF;
for(const c of["islamic-umalqura","islamic"]){try{const f=new Intl.DateTimeFormat("en-u-ca-"+c+"-nu-latn",{day:"numeric",month:"numeric",year:"numeric",timeZone:"UTC"});if(f.resolvedOptions().calendar.startsWith("islamic")){HF=f;break}}catch(e){}}
const hcache={};
function hij(d){const k=keyOf(d)+"|"+S.off;if(hcache[k])return hcache[k];
  const u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()-S.off,12));const o={};
  for(const p of HF.formatToParts(u)){if(p.type==="day")o.d=+p.value;if(p.type==="month")o.m=+p.value;if(p.type==="year"||p.type==="relatedYear")o.y=o.y||parseInt(p.value)}
  return hcache[k]=o}
const gfmt=(d,o)=>d.toLocaleDateString(S.lang==="id"?"id-ID":"en-GB",o);

let DAYS=[],RSTART=null,REND=null,SEASONY=0;
function build(){DAYS=[];const t0=today(),h=hij(t0);SEASONY=h.m<=9?h.y:h.y+1;
  for(let i=-120;i<=420;i++){const d=add(t0,i),x=hij(d);
    if(x.y===SEASONY&&x.m>=7&&x.m<=9)DAYS.push({d,k:keyOf(d),hd:x.d,hm:x.m});else if(DAYS.length&&(x.y>SEASONY||x.m>9))break}
  RSTART=DAYS.find(x=>x.hm===9)?.d||null;REND=DAYS.length?DAYS[DAYS.length-1].d:null}
const infoOf=k=>DAYS.find(x=>x.k===k);
const sunnahDay=x=>x&&x.hm!==9&&((x.d.getDay()===1||x.d.getDay()===4)||(x.hd>=13&&x.hd<=15));

const promptsFor=k=>{const x=infoOf(k);let p=x&&x.hm===9?[...JP.ram]:[...JP.base];if(x&&x.hm===9&&x.hd>=20)p=p.concat(JP.last);return p.concat(JP.note)};

/* ---------- view routing ---------- */
const VIEWS=["home","today","jurnal","riwayat","fasting","dzikir","sedekah","quran","guide","settings"];
let curView="";
const moreEl=document.getElementById("more"),moreBtn=document.getElementById("moreBtn");
function closeMore(){moreEl.hidden=true;moreBtn.setAttribute("aria-expanded","false")}
moreBtn.onclick=()=>{const open=moreEl.hidden;moreEl.hidden=!open;moreBtn.setAttribute("aria-expanded",String(open));if(open)moreEl.querySelector("a").focus()};
moreEl.addEventListener("click",e=>{if(e.target===moreEl)closeMore()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!moreEl.hidden){closeMore();moreBtn.focus()}});
function route(){const h=location.hash.slice(1),v=VIEWS.includes(h)?h:"home";
  if(curView==="jurnal"&&v!=="jurnal")jAutoSave(true);
  curView=v;
  for(const x of VIEWS)document.getElementById("v-"+x).classList.toggle("on",x===v);
  document.getElementById("hero").hidden=v!=="home";
  document.querySelectorAll(".tabs a,.bnav a,.msheet a").forEach(a=>{if(a.dataset.v===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  moreBtn.classList.toggle("in",["riwayat","fasting","sedekah","quran","guide","settings"].includes(v));
  closeMore();if(v==="home")renderHome();if(v==="jurnal")renderJr();if(v==="dzikir")renderDz();if(v==="riwayat")renderHist()}
addEventListener("hashchange",()=>{route();scrollTo({top:0})});
let toastT;
function toast(m){const el=document.getElementById("toast");el.textContent=m;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},3000)}

/* ---------- hero ---------- */
function phaseKey(){const h=hij(today());if(h.m>=7&&h.m<=10)return h.m;return"pre"}
function renderHero(){const td=today(),h=hij(td);
  const nm=MODE==="cloud"&&GUSER?(GUSER.name||""):S.nick;document.getElementById("greet").textContent=nm?"Assalamu'alaikum, "+nm:"Assalamu'alaikum";
  document.getElementById("hijriToday").textContent=h.d+" "+t("hm")[h.m-1]+" "+h.y+" H · "+gfmt(td,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const p=t("ph")[phaseKey()];document.getElementById("phaseTitle").textContent=p[0];document.getElementById("phaseSub").textContent=p[1];
  const n=RSTART?diff(td,RSTART):0;document.getElementById("cdDays").textContent=n>0?n:(h.m===9?"✓":"–");
  if(n<=0&&h.m===9)document.querySelector("[data-i=toRamadhan]").textContent=(S.lang==="id"?"Ramadhan hari ke-":"Ramadan day ")+h.d;
  const arc=document.getElementById("arc"),len=arc.getTotalLength(),start=DAYS[0]?.d;let pr=0;
  if(start){const tot=diff(start,REND)+1;pr=Math.max(0,Math.min(1,(diff(start,td)+.5)/tot))}
  document.getElementById("arcDone").setAttribute("stroke-dasharray",(pr*100)+" 100");
  const pt=arc.getPointAtLength(pr*len),y=document.getElementById("youDot");y.setAttribute("cx",pt.x);y.setAttribute("cy",pt.y);
  const ms=[7,8,9].map(m=>{const a=DAYS.filter(x=>x.hm===m);if(!a.length||!start)return"";const tot=diff(start,REND)+1;const mid=(diff(start,a[0].d)+a.length/2)/tot;const q=arc.getPointAtLength(mid*len);return`<text x="${q.x}" y="${q.y-18}">${esc(t("hm")[m-1])}</text>`});
  document.getElementById("arcMarks").innerHTML=ms.join("")}

/* ---------- today ---------- */
let viewKey=keyOf(today());
const dayRec=k=>S.days[k]||(S.days[k]={c:{},dz:{}});
const KAHFI={id:"kahfi",t:{id:I.id.kahfi,en:I.en.kahfi},s:{id:I.id.kahfiS,en:I.en.kahfiS}};
const CHK_TW=CHK_RAM.find(i=>i.id==="tarawih");
/* tarawih night number for the evening of date k: night n is the evening before Ramadhan day n */
function twNight(k){const d=add(fromKey(k),1),h=hij(d);return h.m===9?h.d:0}
function builtinsFor(k){const x=infoOf(k),d=fromKey(k);let a=[...CHK];
  if(x&&x.hm===9){a=[CHK_RAM[0],CHK_RAM[1],...CHK.slice(0,5),CHK_RAM[2],CHK_RAM[3],CHK[5],CHK[6],CHK[7]];if(x.hd>=21)a.push(CHK_LAST)}
  else{if(S.fast[k]||sunnahDay(x||{d,hm:0,hd:hij(d).d}))a.unshift(CHK_FAST);if(S.qd.owe-S.qd.paid>0)a.push(CHK_QADHA)}
  if(twNight(k)){const i=a.findIndex(z=>z.id==="witir");a.splice(i<0?a.length:i,0,CHK_TW)}
  if(d.getDay()===5)a.push(KAHFI);
  return a}
function customFor(k){const x=infoOf(k),ram=!!(x&&x.hm===9),wd=fromKey(k).getDay();
  return(S.custom||[]).filter(c=>(c.ph==="all"||(c.ph==="ram"&&ram)||(c.ph==="pre"&&!ram))&&(!c.wd||!c.wd.length||c.wd.includes(wd)))
    .map(c=>({id:c.id,t:{id:c.n,en:c.n},s:{id:c.note||"",en:c.note||""},cu:1}))}
function itemsFor(k){const h=S.hide||{};return builtinsFor(k).filter(i=>!h[i.id]).concat(customFor(k))}
function renderFri(){const k=keyOf(today()),d=fromKey(k),el=document.getElementById("friday"),now=new Date();
  const fri=d.getDay()===5,thuNight=d.getDay()===4&&now.getHours()>=18;
  if(!fri&&!thuNight){el.hidden=true;return}el.hidden=false;
  const fk=fri?k:keyOf(add(d,1)),done=!!(S.days[fk]&&S.days[fk].c.kahfi);
  el.innerHTML=`<div><h3>📗 ${esc(fri?t("friT"):t("friT0"))}</h3><ul>${t("friL").map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div><button class="btn${done?" ok":""}" id="friBtn" data-k="${fk}">${esc(done?"✓ "+t("friDone"):t("friBtn"))}</button>`}
document.getElementById("friday").addEventListener("click",e=>{const b=e.target.closest("#friBtn");if(!b)return;const r=dayRec(b.dataset.k);if(r.c.kahfi)delete r.c.kahfi;else{r.c.kahfi=1;toast("📗 "+t("friDone"))}save();renderHome();renderToday()});

/* ---------- du'a of the day: a bounded list with back and forth ---------- */
const dayNum=d=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
let doaIdx=null,doaCur=0,doaN=1,doaStart=0;
function doaList(){const x=infoOf(keyOf(today()));const lq=!!(x&&x.hm===9&&x.hd>=20);return{lq,list:lq?[DOA[2],...DUA]:DUA}}
function renderDoa(focusId){const td=today(),x=infoOf(keyOf(td)),{lq,list}=doaList();
  doaN=list.length;doaStart=lq?0:((dayNum(td)%DUA.length)+DUA.length)%DUA.length;doaCur=doaIdx===null?doaStart:doaIdx;
  const main=list[doaCur],isToday=doaCur===doaStart;
  const lbl=isToday?(lq?t("doaLQ"):t("doaL")):(lq&&doaCur===0?t("doaLQ"):"Doa");
  let extra="";
  if(x&&x.hm===9)extra=`<div class="iftar"><b>🍽️ ${esc(t("doaIftar"))}</b><div class="ar">${esc(DOA[1].ar)}</div><div class="lat">${esc(DOA[1].la)}</div><p style="margin:4px 0">${esc(L(DOA[1].tr))}</p><div class="src">${esc(DOA[1].src)}</div></div>`;
  if(td.getDay()===5)extra+=`<p class="src">${esc(t("doaFri"))}</p>`;
  const el=document.getElementById("doaToday");
  el.innerHTML=`<div class="lbl"><span>🤲 ${esc(lbl)}</span><div class="nav"><button id="doaPrev" aria-label="${esc(t("doaPrev"))}">‹</button><span aria-live="polite">${esc(fill(t("doaOf"),{i:doaCur+1,n:doaN}))}</span><button id="doaNx" aria-label="${esc(t("doaNextL"))}">›</button></div></div>
  <div class="ar">${esc(main.ar)}</div><div class="lat">${esc(main.la)}</div><p>${esc(L(main.tr))}</p><div class="src">${esc(main.src)}</div>
  ${isToday?"":`<button class="back" id="doaBack">${esc(t("doaBack"))}</button>`}${extra}`;
  if(focusId){const f=document.getElementById(focusId);if(f)f.focus()}}
function doaGo(step){doaIdx=((doaCur+step)%doaN+doaN)%doaN;renderDoa(step<0?"doaPrev":"doaNx")}
{const el=document.getElementById("doaToday");let sx=null,sy=0;
  el.addEventListener("click",e=>{if(e.target.closest("#doaPrev"))doaGo(-1);else if(e.target.closest("#doaNx"))doaGo(1);else if(e.target.closest("#doaBack")){doaIdx=null;renderDoa("doaToday")}});
  el.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")doaGo(-1);if(e.key==="ArrowRight")doaGo(1)});
  el.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
  el.addEventListener("touchend",e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;sx=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)doaGo(dx<0?1:-1)})}

/* ---------- journal: one question a day, mood, explicit save ---------- */
const jEntry=k=>J[k]||{mood:"",a:{}};
let jKey=keyOf(today()),jDraft=null;
function jPrompts(k){const x=infoOf(k);let p=x&&x.hm===9?JQ.ram:JQ.base;if(x&&x.hm===9&&x.hd>=20)p=JQ.last.concat(p);return p}
function qLabel(id){const all=[...JQ.last,...JQ.ram,...JQ.base,...JP.base,...JP.ram,...JP.last,...JP.note];const p=all.find(x=>x[0]===id);return p?(S.lang==="id"?p[1]:p[2]):id}
function jFresh(k){const e=jEntry(k),ps=jPrompts(k),a=Object.assign({},e.a);let q=e.q;
  if(!q){const done=ps.find(p=>a[p[0]]);q=done?done[0]:ps[dayNum(fromKey(k))%ps.length][0]}
  return{k,mood:e.mood||"",q,ans:a,dirty:false}}
function renderJr(){const k=jKey;if(!jDraft||jDraft.k!==k)jDraft=jFresh(k);else if(!jDraft.dirty){const q=jDraft.q;jDraft=jFresh(k);jDraft.q=q}
  const d=fromKey(k),h=hij(d),tx=document.getElementById("jText");
  document.getElementById("jrT").textContent=k===keyOf(today())?t("jTitleToday"):t("jrOther")+gfmt(d,{day:"numeric",month:"long"});
  document.getElementById("jDate").textContent=gfmt(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+" · "+h.d+" "+t("hm")[h.m-1]+" "+h.y+" H";
  document.getElementById("jNext").disabled=k===keyOf(today());
  document.getElementById("moods").innerHTML=MOODS.map(m=>`<button data-m="${m}" aria-pressed="${jDraft.mood===m}"><span class="e" aria-hidden="true">${MOOD_EMO[m]}</span>${esc(t("moods")[m])}</button>`).join("");
  document.getElementById("jQ").textContent=qLabel(jDraft.q);
  tx.placeholder=t("jPh");if(document.activeElement!==tx)tx.value=jDraft.ans[jDraft.q]||"";
  const others=Object.entries(jDraft.ans).filter(([id,v])=>v&&id!==jDraft.q);
  document.getElementById("jOld").innerHTML=others.length?`<dl class="jold"><dt style="margin-bottom:6px">${esc(t("jOld"))}</dt>${others.map(([id,v])=>`<dt>${esc(qLabel(id))}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`:"";
  jStatus()}
function jStatus(){const el=document.getElementById("jStat");if(!el)return;
  if(jDraft&&jDraft.dirty){el.textContent="● "+t("jUnsaved");el.classList.add("dirty");return}
  el.classList.remove("dirty");const e=J[jKey];
  el.textContent=e&&e.t?"✓ "+(MODE==="cloud"?(SYNC==="saving"?t("saving"):SYNC==="err"?t("saveErr"):t("saved")):t("savedDev"))+" · "+new Date(e.t).toLocaleTimeString(S.lang==="id"?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"}):""}
function setJ(k,fn){const e=JSON.parse(JSON.stringify(jEntry(k)));fn(e);e.t=Date.now();e.k=k;J[k]=e;saveJ(k);jStatus();renderJList()}
function jSaveNow(){if(!jDraft)return false;const d=jDraft;
  setJ(d.k,e=>{e.mood=d.mood;e.q=d.q;e.a=Object.assign({},e.a,d.ans)});d.dirty=false;jStatus();return true}
function jAutoSave(notify){if(jDraft&&jDraft.dirty){jSaveNow();if(notify)toast(t("jAuto"))}}
document.getElementById("moods").addEventListener("click",ev=>{const b=ev.target.closest("[data-m]");if(!b)return;jDraft.mood=jDraft.mood===b.dataset.m?"":b.dataset.m;jDraft.dirty=true;renderJr();document.querySelector(`#moods [data-m="${b.dataset.m}"]`).focus()});
document.getElementById("jText").addEventListener("input",ev=>{jDraft.ans[jDraft.q]=ev.target.value;jDraft.dirty=true;jStatus()});
document.getElementById("jText").addEventListener("keydown",ev=>{if(ev.key==="Enter"&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();document.getElementById("jSave").click()}});
document.getElementById("jSave").onclick=()=>{jSaveNow();toast(t("jSaved"));renderJr();renderTiles()};
document.getElementById("jNewQ").onclick=()=>{const ps=jPrompts(jKey),i=ps.findIndex(p=>p[0]===jDraft.q);jDraft.q=ps[(i+1)%ps.length][0];renderJr();document.getElementById("jText").focus()};
document.getElementById("jPrev").onclick=()=>{jAutoSave(true);jKey=keyOf(add(fromKey(jKey),-1));jDraft=null;renderJr()};
document.getElementById("jNext").onclick=()=>{const n=add(fromKey(jKey),1);if(n<=today()){jAutoSave(true);jKey=keyOf(n);jDraft=null;renderJr()}};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")jAutoSave(false)});
function renderJList(){const q=(document.getElementById("jSearch").value||"").toLowerCase();
  const ks=Object.keys(J).filter(k=>{const e=J[k];return e&&(e.mood||Object.values(e.a||{}).some(v=>v))}).sort().reverse();
  const items=ks.filter(k=>!q||JSON.stringify(J[k].a).toLowerCase().includes(q));
  document.getElementById("jList").innerHTML=items.length?items.map(k=>{const e=J[k],d=fromKey(k),h=hij(d);
    return`<article class="card"><div class="top2"><b>${e.mood?`<span aria-hidden="true">${MOOD_EMO[e.mood]||""}</span> `:""}${esc(gfmt(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))} · ${h.d} ${esc(t("hm")[h.m-1])}</b><span class="row">${e.mood?`<span class="mood">${esc(t("moods")[e.mood]||"")}</span>`:""}<button class="btn" data-open="${k}">${esc(t("jOpen"))}</button></span></div>
    <dl>${Object.entries(e.a||{}).filter(([,v])=>v).map(([id,v])=>`<div><dt>${esc(qLabel(id))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></article>`}).join(""):`<p class="mute">${esc(t("jEmpty"))}</p>`}
document.getElementById("jList").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(!b)return;jAutoSave(true);jKey=b.dataset.open;jDraft=null;renderJr();document.getElementById("jr").scrollIntoView({block:"start"});document.getElementById("jText").focus({preventScroll:true})});
document.getElementById("jSearch").addEventListener("input",renderJList);
document.getElementById("jCopy").onclick=async()=>{
  const txt=Object.keys(J).sort().map(k=>{const e=J[k];const body=Object.entries(e.a||{}).filter(([,v])=>v).map(([id,v])=>"- "+qLabel(id)+": "+v).join("\n");return body||e.mood?gfmt(fromKey(k),{weekday:"long",day:"numeric",month:"long",year:"numeric"})+(e.mood?" ("+(MOOD_EMO[e.mood]||"")+" "+t("moods")[e.mood]+")":"")+"\n"+body:""}).filter(Boolean).join("\n\n");
  const m=document.getElementById("jCopyMsg");try{await navigator.clipboard.writeText(txt);m.textContent=t("copied")}catch(e){m.textContent=t("copyFail")}};

/* ---------- deeds checklist, grouped by time of day ---------- */
function pctFor(k){const r=S.days[k];if(!r)return 0;const it=itemsFor(k);return it.length?it.filter(i=>r.c[i.id]).length/it.length:0}
function qNeed(){const end=S.q.by==="sya"?(RSTART?add(RSTART,-1):REND):REND;if(!end)return{need:0};
  const read=Object.values(S.q.log).reduce((a,b)=>a+(+b||0),0),goal=S.q.t*604,left=Math.max(0,goal-read),dl=Math.max(1,diff(today(),end)+1);
  const readToday=+S.q.log[keyOf(today())]||0;return{read,left,dl,need:Math.ceil((left+readToday)/dl),goal}}
function hintFor(i,k,x,d,qn){let s=L(i.s);if(i.id==="tarawih")s=fill(t("twNight"),{n:twNight(k)})+s;if(i.id==="quran")s=(S.lang==="id"?"Target: ":"Goal: ")+qn.need+(S.lang==="id"?" halaman hari ini.":" pages today.");
  if(i.id==="fast"&&x&&sunnahDay(x)){const w=[];if([1,4].includes(d.getDay()))w.push(t("mk"));if(x.hd>=13&&x.hd<=15)w.push(t("bidh"));s=w.join(", ")+". "+s}return s}
function renderToday(){const k=viewKey,d=fromKey(k),r=dayRec(k),x=infoOf(k),h=hij(d);
  document.getElementById("todayTitle").textContent=k===keyOf(today())?t("todayTitle"):gfmt(d,{weekday:"long",day:"numeric",month:"long"});
  document.getElementById("todayDate").textContent=gfmt(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+" · "+h.d+" "+t("hm")[h.m-1]+" "+h.y+" H";
  document.getElementById("dNext").disabled=k===keyOf(today());
  const qn=qNeed(),it=itemsFor(k),grp={pagi:[],day:[],malam:[]};
  for(const i of it)grp[ITEM_GRP[i.id]||"day"].push(i);
  document.getElementById("chkList").innerHTML=[["pagi","gPagi"],["day","gDay"],["malam","gMalam"]].filter(([g])=>grp[g].length).map(([g,l])=>`<div class="grp">${esc(t(l))}</div><ul class="chk">${grp[g].map(i=>{const s=hintFor(i,k,x,d,qn);
    return`<li><label><input type="checkbox" data-c="${i.id}" ${r.c[i.id]?"checked":""}><span style="display:flex;gap:10px;align-items:flex-start"><span class="em" aria-hidden="true">${ITEM_EMO[i.id]||(i.cu?"📌":"•")}</span><span><b>${esc(L(i.t))}</b>${s?`<span class="hint">${esc(s)}</span>`:""}</span></span></label></li>`}).join("")}</ul>`).join("");
  const done=it.filter(i=>r.c[i.id]).length,p=it.length?Math.round(done/it.length*100):0;
  document.getElementById("pLbl").textContent=done+" "+t("of")+" "+it.length;document.getElementById("pPct").textContent=it.length&&done===it.length?t("allOk"):fill(t("left"),{n:it.length-done});document.getElementById("pBar").style.width=p+"%";
  renderTw();if(!document.getElementById("cust").hidden)renderCust()}
document.getElementById("chkList").addEventListener("change",e=>{const id=e.target.dataset.c;if(!id)return;const before=pctFor(viewKey),r=dayRec(viewKey);if(e.target.checked)r.c[id]=1;else delete r.c[id];
  if(id==="fast"||id==="rfast"){const x=infoOf(viewKey);if(x){if(e.target.checked)S.fast[viewKey]=2;else if(S.fast[viewKey]===2)delete S.fast[viewKey];}}
  save();renderToday();renderFast();renderHome();if(pctFor(viewKey)===1&&before<1)toast(t("allDone"));const f=document.querySelector(`#chkList [data-c="${id}"]`);if(f)f.focus()});
document.getElementById("dPrev").onclick=()=>{viewKey=keyOf(add(fromKey(viewKey),-1));renderToday()};
document.getElementById("dNext").onclick=()=>{const n=add(fromKey(viewKey),1);if(n<=today()){viewKey=keyOf(n);renderToday()}};

/* ---------- prayer times (PrayTimes method, Kemenag parameters) ---------- */
const D2R=Math.PI/180,sn=x=>Math.sin(x*D2R),cs=x=>Math.cos(x*D2R),tn=x=>Math.tan(x*D2R);
const asn=x=>Math.asin(x)/D2R,acs=x=>Math.acos(x)/D2R,atn2=(y,x)=>Math.atan2(y,x)/D2R,acot=x=>Math.atan(1/x)/D2R;
const fixA=a=>a-360*Math.floor(a/360),fixH=a=>a-24*Math.floor(a/24);
function jul(y,m,d){if(m<=2){y-=1;m+=12}const A=Math.floor(y/100),B=2-A+Math.floor(A/4);return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5}
function sunPos(jd){const D=jd-2451545,g=fixA(357.529+0.98560028*D),q=fixA(280.459+0.98564736*D),Lm=fixA(q+1.915*sn(g)+0.02*sn(2*g)),e=23.439-0.00000036*D;
  return{dec:asn(sn(e)*sn(Lm)),eqt:q/15-fixH(atn2(cs(e)*sn(Lm),cs(Lm))/15)}}
function prayTimes(y,m,d,lat,lng,tz){const jd=jul(y,m,d)-lng/(15*24);
  const mid=x=>fixH(12-sunPos(jd+x).eqt);
  const ang=(a,x,ccw)=>{const dec=sunPos(jd+x).dec,v=(-sn(a)-sn(dec)*sn(lat))/(cs(dec)*cs(lat)),T=acs(Math.max(-1,Math.min(1,v)))/15;return mid(x)+(ccw?-T:T)};
  const asr=x=>{const dec=sunPos(jd+x).dec;return ang(-acot(1+tn(Math.abs(lat-dec))),x)};
  let T={fajr:5,sunrise:6,dhuhr:12,asr:13,sunset:18,isha:18};
  for(let i=0;i<2;i++){const p=k=>T[k]/24;T={fajr:ang(20,p("fajr"),1),sunrise:ang(0.833,p("sunrise"),1),dhuhr:mid(p("dhuhr")),asr:asr(p("asr")),sunset:ang(0.833,p("sunset")),isha:ang(18,p("isha"))}}
  const a=h=>h+tz-lng/15,ih=2/60;
  const o={fajr:a(T.fajr)+ih,sunrise:a(T.sunrise)-ih,dhuhr:a(T.dhuhr)+ih,asr:a(T.asr)+ih,maghrib:a(T.sunset)+ih,isha:a(T.isha)+ih};o.imsak=o.fajr-10/60;return o}
const PORDER=["imsak","fajr","sunrise","dhuhr","asr","maghrib","isha"];
const hhmm=h=>{const m=Math.round(h*60),x=((m%1440)+1440)%1440;return pad(Math.floor(x/60))+"."+pad(x%60)};
const durTxt=hrs=>{const m=Math.max(1,Math.round(hrs*60));return m>=60?fill(t("hm2"),{h:Math.floor(m/60),m:m%60}):fill(t("mOnly"),{m})};
let ptEdit=false;
function locNow(tz){const n=new Date(Date.now()+tz*3600e3);return{y:n.getUTCFullYear(),m:n.getUTCMonth()+1,d:n.getUTCDate(),h:n.getUTCHours()+n.getUTCMinutes()/60+n.getUTCSeconds()/3600}}
function renderPt(){const el=document.getElementById("ptCard"),lc=S.loc;
  if(!lc||ptEdit){const sel=lc&&lc.n!=="@geo"?lc.n:"";
    el.innerHTML=`<h3>🕌 ${esc(t("ptT"))}</h3><p class="mute" style="margin:6px 0 0">${esc(t("ptPick"))}</p><div class="loc"><label class="jlab" for="ptSel" style="margin:0">${esc(t("ptCity"))}</label>
    <select id="ptSel"><option value="">—</option>${CITIES.map((c,i)=>`<option value="${i}" ${sel===c[0]?"selected":""}>${esc(c[0])}</option>`).join("")}</select>
    <div class="row"><button class="btn" id="ptGeo">${esc(t("ptGeo"))}</button>${lc?`<button class="btn" id="ptCancel">${esc(t("ptCancel"))}</button>`:""}</div><p class="src" id="ptMsg" style="margin:0"></p></div>`;return}
  const now=locNow(lc.tz),P=prayTimes(now.y,now.m,now.d,lc.lat,lc.lng,lc.tz);
  const tmr=new Date(Date.UTC(now.y,now.m-1,now.d+1)),P2=prayTimes(tmr.getUTCFullYear(),tmr.getUTCMonth()+1,tmr.getUTCDate(),lc.lat,lc.lng,lc.tz);
  let nx=PORDER.find(p=>P[p]>now.h),nxT=nx?P[nx]:P2.imsak+24;if(!nx)nx="imsak";
  const k=keyOf(today()),x=infoOf(k),xt=infoOf(keyOf(add(today(),1)));
  const fasting=(x&&x.hm===9)||S.fast[k]===1||S.fast[k]===2,fastTmr=(xt&&xt.hm===9)||S.fast[keyOf(add(today(),1))]===1;
  let cd;
  if(fasting&&now.h>=P.imsak&&now.h<P.maghrib)cd=[fill(t("ptIftar"),{d:durTxt(P.maghrib-now.h)}),t("pn").maghrib+" "+hhmm(P.maghrib)];
  else if(fastTmr&&now.h>=P.isha)cd=[fill(t("ptImsak"),{d:durTxt(P2.imsak+24-now.h)}),"Imsak "+hhmm(P2.imsak)];
  else if(fasting&&now.h<P.imsak)cd=[fill(t("ptImsak"),{d:durTxt(P.imsak-now.h)}),"Imsak "+hhmm(P.imsak)];
  else cd=["⏰ "+fill(t("ptIn"),{p:t("pn")[nx],d:durTxt(nxT-now.h)}),t("pn")[nx]+" "+hhmm(nxT)];
  const name=lc.n==="@geo"?t("ptHere"):lc.n;
  el.innerHTML=`<h3><span>🕌 ${esc(t("ptT"))} · ${esc(name)}</span><button class="link" id="ptEdit">${esc(t("ptChange"))}</button></h3>
  <div class="cd">${esc(cd[0])}<small>${esc(cd[1])}</small></div>
  <div class="ptg">${PORDER.map(p=>`<div class="${p===nx?"nx":""}"><span>${esc(t("pn")[p])}</span><b>${hhmm(P[p])}</b></div>`).join("")}</div>
  <p class="src" style="margin:10px 0 0">${esc(t("ptNote"))}</p>`}
document.getElementById("ptCard").addEventListener("click",e=>{
  if(e.target.closest("#ptEdit")){ptEdit=true;renderPt();const s=document.getElementById("ptSel");if(s)s.focus()}
  if(e.target.closest("#ptCancel")){ptEdit=false;renderPt()}
  if(e.target.closest("#ptGeo")){const msg=document.getElementById("ptMsg");
    if(!navigator.geolocation){msg.textContent=t("ptGeoErr");return}
    navigator.geolocation.getCurrentPosition(pos=>{S.loc={n:"@geo",lat:Math.round(pos.coords.latitude*100)/100,lng:Math.round(pos.coords.longitude*100)/100,tz:-new Date().getTimezoneOffset()/60};ptEdit=false;save();renderPt();renderDzMode()},
      ()=>{const m=document.getElementById("ptMsg");if(m)m.textContent=t("ptGeoErr")},{timeout:10000,maximumAge:3600e3})}});
document.getElementById("ptCard").addEventListener("change",e=>{if(e.target.id!=="ptSel"||e.target.value==="")return;const c=CITIES[+e.target.value];S.loc={n:c[0],lat:c[1],lng:c[2],tz:c[3]};ptEdit=false;save();renderPt();renderDzMode()});
setInterval(()=>{if(curView==="home"&&document.visibilityState==="visible")renderPt()},30000);
/* morning dhikr until 'Asr when prayer times are known, else until 15.00 */
function dzAuto(){if(S.loc){const n=locNow(S.loc.tz),P=prayTimes(n.y,n.m,n.d,S.loc.lat,S.loc.lng,S.loc.tz);return n.h>=P.fajr-1&&n.h<P.asr?"p":"s"}return new Date().getHours()<15?"p":"s"}
function renderDzMode(){}

/* ---------- home ---------- */
function streakDays(){let n=0,d=today();if(!(pctFor(keyOf(d))>0))d=add(d,-1);for(let i=0;i<400&&pctFor(keyOf(d))>0;i++){n++;d=add(d,-1)}return n}
function renderProg(){const k=keyOf(today()),r=S.days[k]||{c:{}},it=itemsFor(k),done=it.filter(i=>r.c[i.id]).length,p=it.length?Math.round(done/it.length*100):0,st=streakDays();
  document.getElementById("cdPct").textContent=st;
  const wk=[];for(let i=6;i>=0;i--){const dd=add(today(),-i),v=Math.round(pctFor(keyOf(dd))*100),c=doneCount(keyOf(dd));wk.push(`<div><i title="${c}"><s style="height:${v}%"></s></i>${esc(t("mon")[(dd.getDay()+6)%7])}</div>`)}
  document.getElementById("progCard").innerHTML=`<h3><span>📊 ${esc(t("progT"))}</span><a class="link" href="#today" style="text-decoration:none;display:flex;align-items:center">${esc(t("goList"))} ›</a></h3>
  <div class="row2"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--soft)" stroke-width="14"/><circle cx="60" cy="60" r="50" fill="none" stroke="var(--acc)" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-size="26" font-weight="800" fill="currentColor">${done}/${it.length}</text></svg>
  <div><b>${done} ${esc(t("of"))} ${it.length}</b><div class="mute" style="font-size:14px">${esc(t("ringSub"))}</div><span class="streak">${esc(st?fill(t("streak"),{n:st}):t("streak0"))}</span></div></div>
  <div class="week">${wk.join("")}</div><a class="btn" href="#riwayat" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-top:14px">${esc(t("seeHist"))}</a>`}
function renderTiles(){const k=keyOf(today()),r=S.days[k]||{c:{},dz:{}},x=infoOf(k),tl=[];
  const m=dzAuto(),dzi=DZ.filter(d=>d.m==="b"||d.m===m),dzd=dzi.filter(d=>((r.dz||{})[m+d.id]||0)>=d.n).length;
  tl.push({e:m==="p"?"🌅":"🌇",t:t(m==="p"?"tDzP":"tDzS"),s:fill(t("tDone"),{a:dzd,b:dzi.length}),href:"#dzikir",dzm:m,ok:dzd===dzi.length});
  const sd=S.sed.filter(e=>e.k===k).reduce((a,e)=>a+e.a,0);
  tl.push(sd?{e:"💝",t:t("tSedT"),s:fill(t("tSedDone"),{x:money(sd)}),href:"#sedekah",ok:1}:{e:"💝",t:t("tSedT"),s:fill(t("tSedTap"),{x:money(S.defAmt)}),act:"sed"});
  const qn=qNeed(),rd=+S.q.log[k]||0;tl.push({e:"📖",t:t("tQT"),s:fill(t("tQs"),{a:rd,b:qn.need||0}),href:"#quran",ok:qn.need>0&&rd>=qn.need});
  let fs,fok=0;if(x&&x.hm===9){fs=fill(t("tFastR"),{n:x.hd});fok=!!r.c.rfast}else if(S.fast[k]||sunnahDay(x)){fs=t("tFastS");fok=S.fast[k]===2}
  else{const nx=DAYS.find(z=>z.d>today()&&z.hm!==9&&(S.fast[z.k]===1||sunnahDay(z)));fs=nx?fill(t("tFastN"),{d:gfmt(nx.d,{weekday:"long",day:"numeric",month:"short"})}):t("tFastNone")}
  tl.push({e:"🌙",t:t("tFastT"),s:fs,href:"#fasting",ok:fok});
  const je=J[k];const jw=je&&(je.mood||Object.values(je.a||{}).some(v=>v));
  tl.push({e:jw&&je.mood?MOOD_EMO[je.mood]:"📝",t:t("tJT"),s:jw?t("tJdone"):t("tJs"),href:"#jurnal",ok:jw});
  const tw=twNight(k);
  if(tw){const e=(S.tw||{})[tw];tl.push({e:"🌃",t:t("tTwT"),s:e&&e.r?e.r+" "+t("rak")+" ✓":fill(t("tTwS"),{n:tw}),href:"#today",ok:e&&e.r})}
  else if(fromKey(k).getDay()===5)tl.push({e:"📗",t:t("tKahfiT"),s:r.c.kahfi?t("tKahfiOk"):t("tKahfiS"),act:"kahfi",ok:r.c.kahfi});
  else tl.push({e:"📚",t:t("tGuideT"),s:t("tGuideS"),href:"#guide"});
  document.getElementById("tiles").innerHTML=tl.map(o=>{const inner=`<span class="e" aria-hidden="true">${o.e}</span><span><b>${esc(o.t)}</b><small>${esc(o.s)}</small></span>`;
    return o.act?`<button class="tile${o.ok?" ok":""}" data-act="${o.act}">${inner}</button>`:`<a class="tile${o.ok?" ok":""}" href="${o.href}"${o.dzm?` data-dzm="${o.dzm}"`:""}>${inner}</a>`}).join("")}
document.getElementById("tiles").addEventListener("click",e=>{const a=e.target.closest("[data-dzm]");if(a)mode=a.dataset.dzm;
  const b=e.target.closest("[data-act]");if(!b)return;const k=keyOf(today());
  if(b.dataset.act==="sed"){addSed(k,S.defAmt,"");toast(fill(t("sedToast"),{x:money(S.defAmt)}))}
  if(b.dataset.act==="kahfi"){const r=dayRec(k);if(r.c.kahfi)delete r.c.kahfi;else{r.c.kahfi=1;toast("📗 "+t("friDone"))}save();renderHome();renderToday()}});
let deferredPrompt=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;renderInst()});
function renderInst(){const el=document.getElementById("instCard"),sa=matchMedia("(display-mode: standalone)").matches||navigator.standalone,ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  if(sa||(!deferredPrompt&&!ios)){el.hidden=true;return}el.hidden=false;
  el.innerHTML=`<b>${esc(t("instT"))}</b><p class="mute" style="margin:4px 0 10px;font-size:14px">${esc(t("instS"))}</p>${deferredPrompt?`<button class="btn p" id="instBtn">${esc(t("instBtn"))}</button>`:`<p class="src" style="margin:0">${esc(t("instIos"))}</p>`}`}
document.getElementById("instCard").addEventListener("click",async e=>{if(!e.target.closest("#instBtn")||!deferredPrompt)return;deferredPrompt.prompt();try{await deferredPrompt.userChoice}catch(_){}deferredPrompt=null;renderInst()});
function renderHome(){renderFri();renderPt();renderProg();renderTiles();renderDoa();renderInst();
  const x=infoOf(keyOf(today())),ph=x&&x.hm===9&&x.hd>=21?"last":phaseKey();document.getElementById("todayTip").textContent="💡 "+(t("tips")[ph]||t("tips").pre)}


/* ---------- history & weekly report ---------- */
const doneCount=k=>{const r=S.days[k];return r&&r.c?Object.values(r.c).filter(Boolean).length:0};
function dzSessions(k){const r=S.days[k];if(!r||!r.dz)return 0;let n=0;for(const m of["p","s"]){const it=DZ.filter(d=>d.m==="b"||d.m===m);if(it.every(d=>(r.dz[m+d.id]||0)>=d.n))n++}return n}
function dayStats(k){const c=doneCount(k),sd=S.sed.filter(e=>e.k===k).reduce((a,e)=>a+e.a,0),pg=+S.q.log[k]||0,dz=dzSessions(k),je=J[k],jr=!!(je&&(je.mood||Object.values(je.a||{}).some(v=>v)));
  const tw=Object.values(S.tw||{}).filter(e=>e&&e.r&&e.k===k).length;
  return{k,c,sd,pg,dz,jr,tw,fast:S.fast[k]===2?1:0,act:c>0||sd>0||pg>0||dz>0||jr}}
function weekKeys(off){const t0=today(),mon=add(t0,-((t0.getDay()+6)%7)+off*7);return Array.from({length:7},(_,i)=>keyOf(add(mon,i)))}
function sumStats(ks){const d=ks.map(dayStats);const s=f=>d.reduce((a,x)=>a+x[f],0);
  return{d,act:d.filter(x=>x.act).length,c:s("c"),fast:s("fast"),sd:s("sd"),sdD:d.filter(x=>x.sd>0).length,pg:s("pg"),dz:s("dz"),tw:s("tw"),jr:d.filter(x=>x.jr).length}}
let wkOff=0,hmOff=0;
function renderWeek(){const ks=weekKeys(wkOff),W=sumStats(ks),P=sumStats(weekKeys(wkOff-1)),tk=keyOf(today());
  const a=W.act,lvl=a===0?0:a<=2?1:a<=4?2:a<=6?3:4,M=t("wkM")[lvl];
  const f=d=>gfmt(fromKey(d),{day:"numeric",month:"short"}),range=f(ks[0])+" – "+f(ks[6]);
  const best=W.d.reduce((b,x)=>x.c>b.c?x:b,{c:0});
  const diffN=W.c-P.c,cmp=(P.c||W.c)?(diffN>0?fill(t("wkUp"),{n:diffN}):diffN<0?fill(t("wkDown"),{n:-diffN}):t("wkSame")):"";
  const mx=Math.max(1,...W.d.map(x=>x.c));
  const stats=[["🗓️",a+"/7",t("wkAct")],["✅",W.c,t("wkChk")],["🌙",W.fast,t("wkFast")],["💝",W.sd?money(W.sd):"–",t("wkSed")+(W.sdD?" · "+W.sdD+"×":"")],["📖",W.pg,t("wkPg")],["📿",W.dz,t("wkDz")],["📝",W.jr,t("wkJr")]];
  if(W.tw)stats.push(["🌃",W.tw,t("wkTw")]);
  document.getElementById("wrCard").innerHTML=`<div class="wtop"><h3 style="font-size:20px">📬 ${esc(t("wkT"))}: ${esc(range)}</h3>
   <div class="dnav"><button id="wkPrev" aria-label="${esc(t("wkPrev"))}">‹</button><button id="wkNext" aria-label="${esc(t("wkNext"))}" ${wkOff>=0?"disabled":""}>›</button></div></div>
  <div class="msg"><span class="e" aria-hidden="true">${M[0]}</span><div><b>${esc(M[1])}</b><p>${esc(M[2])}</p></div></div>
  <div class="wst2">${stats.map(s=>`<div><span class="e" aria-hidden="true">${s[0]}</span><b>${esc(String(s[1]))}</b><span>${esc(s[2])}</span></div>`).join("")}</div>
  <div class="wbars" aria-hidden="true">${W.d.map(x=>`<div><b>${x.c||""}</b><i class="${x.c?"":"z"}" style="height:${Math.max(4,x.c/mx*100)}%"></i>${esc(t("mon")[(fromKey(x.k).getDay()+6)%7])}${x.k===tk?" •":""}</div>`).join("")}</div>
  ${best.c?`<p class="cmp" style="font-weight:600">🏅 ${esc(fill(t("wkBest"),{d:gfmt(fromKey(best.k),{weekday:"long"}),n:best.c}))}</p>`:""}
  ${cmp?`<p class="cmp">${esc(cmp)}</p>`:""}<p class="hq">${esc(t("wkHadith"))}</p>`}
function renderHCal(){const t0=today(),m0=new Date(t0.getFullYear(),t0.getMonth()+hmOff,1,12),y=m0.getFullYear(),mo=m0.getMonth(),n=new Date(y,mo+1,0).getDate(),lead=(m0.getDay()+6)%7,tk=keyOf(t0);
  let cells="";for(let i=0;i<lead;i++)cells+="<div></div>";
  for(let dd=1;dd<=n;dd++){const d=new Date(y,mo,dd,12),k=keyOf(d),c=doneCount(k),h=hij(d),fut=d>t0,lv=c===0?"":c<=3?"l1":c<=6?"l2":c<=9?"l3":"l4";
    cells+=`<button data-hk="${k}" class="${lv}${k===tk?" td":""}" ${fut?"disabled":""} aria-label="${esc(gfmt(d,{weekday:"long",day:"numeric",month:"long"}))}: ${c}"><b>${dd}</b><small>${h.d}</small></button>`}
  const h1=hij(new Date(y,mo,1,12)),h2=hij(new Date(y,mo,n,12)),hm=t("hm");
  document.getElementById("calHist").innerHTML=`<div class="wtop" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><h3 style="font-size:20px">🗓️ ${esc(gfmt(m0,{month:"long",year:"numeric"}))}</h3><div class="src">${esc(hm[h1.m-1]+(h1.m!==h2.m?" – "+hm[h2.m-1]:"")+" "+h2.y+" H")}</div></div>
   <div class="dnav"><button id="hmPrev" aria-label="${esc(t("calPrev"))}">‹</button><button id="hmNext" aria-label="${esc(t("calNext"))}" ${hmOff>=0?"disabled":""}>›</button></div></div>
  <div class="hcal">${t("mon").map(w=>`<div class="wd">${esc(w)}</div>`).join("")}${cells}</div>
  <div class="hleg">${esc(t("calLeg"))} <i></i><i class="l1" style="background:light-dark(#e3dcff,#2c2361)"></i><i style="background:light-dark(#c3b6ff,#3f338a)"></i><i style="background:light-dark(#9583ee,#5b4bbf)"></i><i style="background:var(--pri)"></i> ${esc(t("calLeg2"))}</div>`}
function renderHist(){if(!document.getElementById("wrCard"))return;renderWeek();renderHCal()}
document.getElementById("v-riwayat").addEventListener("click",e=>{
  if(e.target.closest("#wkPrev")){wkOff--;renderWeek();document.getElementById("wkPrev").focus()}
  if(e.target.closest("#wkNext")&&wkOff<0){wkOff++;renderWeek();document.getElementById(wkOff<0?"wkNext":"wkPrev").focus()}
  if(e.target.closest("#hmPrev")){hmOff--;renderHCal();document.getElementById("hmPrev").focus()}
  if(e.target.closest("#hmNext")&&hmOff<0){hmOff++;renderHCal();document.getElementById(hmOff<0?"hmNext":"hmPrev").focus()}
  const d=e.target.closest("[data-hk]");if(d&&!d.disabled){viewKey=d.dataset.hk;location.hash="today";renderToday()}});

/* ---------- tarawih ---------- */
function renderTw(){const k=viewKey,n=twNight(k),el=document.getElementById("twCard");if(!n){el.hidden=true;return}el.hidden=false;
  const e=(S.tw||{})[n]||{},std=[11,23].includes(e.r);
  el.innerHTML=`<h3>${esc(fill(t("twT"),{n}))}</h3>
  <div class="lab">${esc(t("twR"))}</div><div class="chips"><button data-r="11" aria-pressed="${e.r===11}">${esc(t("r11"))}</button><button data-r="23" aria-pressed="${e.r===23}">${esc(t("r23"))}</button>
  <input type="number" id="twOther" min="1" max="99" inputmode="numeric" aria-label="${esc(t("twOther"))}" placeholder="${esc(t("twOther"))}" value="${e.r&&!std?e.r:""}"></div>
  <div class="lab">${esc(t("twP"))}</div><div class="chips"><button data-p="masjid" aria-pressed="${e.p==="masjid"}">${esc(t("masjid"))}</button><button data-p="rumah" aria-pressed="${e.p==="rumah"}">${esc(t("rumah"))}</button></div>
  <label class="imam"><input type="checkbox" id="twImam" ${e.im?"checked":""}><span><b>${esc(t("twImam"))}</b><br><span class="src">${esc(t("twImamS"))}</span></span></label>
  <p class="src">${esc(t("twNote"))}</p>${e.r?`<button class="btn" id="twClr">${esc(t("twClear"))}</button>`:""}`}
function setTw(fn){const k=viewKey,n=twNight(k);if(!n)return;S.tw=S.tw||{};const e=Object.assign({},S.tw[n]||{});fn(e);
  if(e.r){e.k=k;S.tw[n]=e;dayRec(k).c.tarawih=1}else{delete S.tw[n];delete dayRec(k).c.tarawih}
  save();renderToday();renderTwStat()}
document.getElementById("twCard").addEventListener("click",ev=>{const r=ev.target.closest("[data-r]"),p=ev.target.closest("[data-p]");
  if(r)setTw(e=>{e.r=e.r===+r.dataset.r?0:+r.dataset.r});
  if(p)setTw(e=>{e.p=e.p===p.dataset.p?"":p.dataset.p;if(!e.r)e.r=11});
  if(ev.target.closest("#twClr"))setTw(e=>{e.r=0})});
document.getElementById("twCard").addEventListener("change",ev=>{if(ev.target.id==="twOther"){const v=Math.max(0,Math.min(99,+ev.target.value||0));setTw(e=>{e.r=v})}
  if(ev.target.id==="twImam")setTw(e=>{e.im=ev.target.checked;if(!e.r)e.r=11})});
function renderTwStat(){const el=document.getElementById("twStat"),nights=DAYS.filter(x=>x.hm===9).length||30,tw=S.tw||{};
  const done=Object.keys(tw).filter(n=>tw[n]&&tw[n].r).length,m=Object.values(tw).filter(e=>e&&e.r&&e.p==="masjid").length;
  el.innerHTML=`<h3>${esc(t("twStatT"))}</h3><p class="mute" style="margin:6px 0 0;font-size:14px">${esc(fill(t("twStatS"),{d:done,t:nights,m}))}</p>
  <div class="twg">${Array.from({length:nights},(_,i)=>{const e=tw[i+1];return`<i class="${e&&e.r?(e.p==="masjid"?"m":"d"):""}" title="${e&&e.r?e.r+" "+esc(t("rak")):""}">${i+1}</i>`}).join("")}</div>
  <p class="src" style="margin:8px 0 0">■ ${esc(t("masjid"))} · ■ ${esc(t("rumah"))}</p>`;
  const ps=el.querySelectorAll(".src")[0];if(ps)ps.innerHTML=`<span style="color:var(--acc)">■</span> ${esc(t("masjid"))} · <span style="color:var(--pri)">■</span> ${esc(t("rumah"))}`}

/* ---------- customize deeds ---------- */
const WHEN={fast:"wFast",qadha:"wQadha",sahur:"wRam",rfast:"wRam",iftar:"wRam",feed:"wRam",tarawih:"wTw",lail:"wLast",kahfi:"wFri"};
let custDraft={ph:"all",wd:[]};
function renderCust(){const el=document.getElementById("cust"),hide=S.hide||{};
  const all=[CHK_FAST,...CHK,CHK_QADHA,...CHK_RAM,CHK_LAST,KAHFI];
  const nm=document.getElementById("cuName"),nt=document.getElementById("cuNote");const keepN=nm?nm.value:"",keepT=nt?nt.value:"";
  el.innerHTML=`<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3>${esc(t("custT"))}</h3><button class="btn p" id="custClose">${esc(t("custClose"))}</button></div>
  <div><b>${esc(t("custBuiltin"))}</b><div class="src">${esc(t("custBuiltinS"))}</div></div>
  <div class="bl">${all.map(i=>`<label><input type="checkbox" data-show="${i.id}" ${hide[i.id]?"":"checked"}><span>${esc(L(i.t))}${WHEN[i.id]?` <small>· ${esc(t(WHEN[i.id]))}</small>`:""}</span></label>`).join("")}</div>
  <b>${esc(t("custMine"))}</b>
  <ul class="mine">${(S.custom||[]).length?S.custom.map(c=>`<li><span><b>${esc(c.n)}</b><br><small class="mute">${esc(t(c.ph==="ram"?"whenRam":c.ph==="pre"?"whenPre":"whenAll"))}${c.wd&&c.wd.length?" · "+esc(c.wd.map(w=>t("mon")[(w+6)%7]).join(", ")):""}${c.note?" · "+esc(c.note):""}</small></span><button class="btn" data-cdel="${esc(c.id)}">${esc(t("custDel"))}</button></li>`).join(""):`<li class="mute">${esc(t("custNone"))}</li>`}</ul>
  <form id="cuForm"><label><span>${esc(t("custName"))}</span><input id="cuName" maxlength="60" required placeholder="${esc(t("custNamePh"))}"></label>
  <label><span>${esc(t("custNote"))}</span><input id="cuNote" maxlength="80"></label>
  <div><div class="lab" style="font-size:14px;font-weight:600">${esc(t("custWhen"))}</div><div class="chips">${[["all","whenAll"],["pre","whenPre"],["ram","whenRam"]].map(([v,l])=>`<button type="button" data-ph="${v}" aria-pressed="${custDraft.ph===v}">${esc(t(l))}</button>`).join("")}</div></div>
  <div><div style="font-size:14px;font-weight:600">${esc(t("custDays"))}</div><div class="chips">${[1,2,3,4,5,6,0].map(w=>`<button type="button" data-wd="${w}" aria-pressed="${custDraft.wd.includes(w)}">${esc(t("mon")[(w+6)%7])}</button>`).join("")}</div></div>
  <button class="btn a" type="submit">${esc(t("custAdd"))}</button></form>`;
  document.getElementById("cuName").value=keepN;document.getElementById("cuNote").value=keepT}
document.getElementById("custBtn").onclick=()=>{const el=document.getElementById("cust");el.hidden=!el.hidden;if(!el.hidden){renderCust();el.scrollIntoView({block:"nearest"})}};
document.getElementById("cust").addEventListener("click",ev=>{const ph=ev.target.closest("[data-ph]"),wd=ev.target.closest("[data-wd]"),del=ev.target.closest("[data-cdel]");
  if(ev.target.closest("#custClose")){document.getElementById("cust").hidden=true;document.getElementById("custBtn").focus();return}
  if(ph){custDraft.ph=ph.dataset.ph;renderCust()}
  if(wd){const w=+wd.dataset.wd;custDraft.wd=custDraft.wd.includes(w)?custDraft.wd.filter(x=>x!==w):[...custDraft.wd,w];renderCust()}
  if(del){S.custom=(S.custom||[]).filter(c=>c.id!==del.dataset.cdel);save();renderToday()}});
document.getElementById("cust").addEventListener("change",ev=>{const id=ev.target.dataset.show;if(!id)return;S.hide=Object.assign({},S.hide);if(ev.target.checked)delete S.hide[id];else S.hide[id]=1;save();renderToday()});
document.getElementById("cust").addEventListener("submit",ev=>{ev.preventDefault();const n=document.getElementById("cuName").value.trim();if(!n)return;
  S.custom=[...(S.custom||[]),{id:"u"+Date.now().toString(36),n,note:document.getElementById("cuNote").value.trim(),ph:custDraft.ph,wd:[...custDraft.wd]}];
  custDraft={ph:"all",wd:[]};document.getElementById("cuName").value="";document.getElementById("cuNote").value="";save();renderToday()});

/* ---------- fasting ---------- */
function renderFast(){renderTwStat();const tk=keyOf(today()),warn=[];const wrap=document.getElementById("calWrap");
  const byM=[7,8,9].map(m=>DAYS.filter(x=>x.hm===m));let html="";
  const lastSy=DAYS.filter(x=>x.hm===8).slice(-2).map(x=>x.k);
  for(const arr of byM){if(!arr.length)continue;const m=arr[0].hm;
    html+=`<div class="mon"><h3><span>${esc(t("hm")[m-1])} ${SEASONY} H</span><span class="mute" style="font-size:14px;font-weight:600">${esc(gfmt(arr[0].d,{day:"numeric",month:"short"}))} – ${esc(gfmt(arr[arr.length-1].d,{day:"numeric",month:"short",year:"numeric"}))}</span></h3><div class="cal">`+t("mon").map(w=>`<div class="wd">${w}</div>`).join("");
    const lead=(arr[0].d.getDay()+6)%7;html+="<div></div>".repeat(lead);
    for(const x of arr){const s=S.fast[x.k]||0,cl=[];if(sunnahDay(x))cl.push("sun");if(m===9)cl.push("rm");
      if(s===1)cl.push("pl");if(s===2)cl.push("dn");if(s===3)cl.push("ux");if(x.k===tk)cl.push("td");
      if(s===1&&x.d.getDay()===5){const pv=S.fast[keyOf(add(x.d,-1))],nx=S.fast[keyOf(add(x.d,1))];if(!(pv===1||pv===2||nx===1||nx===2)&&!(x.hd>=13&&x.hd<=15)){cl.push("warn");warn.push(fill(t("wFri"),{d:gfmt(x.d,{day:"numeric",month:"short"})}))}}
      if((s===1)&&lastSy.includes(x.k)){cl.push("warn");warn.push(fill(t("wEnd"),{d:gfmt(x.d,{day:"numeric",month:"short"})}))}
      const lab=gfmt(x.d,{weekday:"long",day:"numeric",month:"long"})+", "+x.hd+" "+t("hm")[m-1];
      html+=`<button class="${cl.join(" ")}" data-f="${x.k}" aria-label="${esc(lab)}"><b>${x.d.getDate()===1||x===arr[0]?esc(gfmt(x.d,{day:"numeric",month:"short"})):x.d.getDate()}</b><small>${x.hd}</small></button>`}
    html+="</div></div>"}
  wrap.innerHTML=html;
  const v=DAYS.map(x=>[x,S.fast[x.k]||0]);
  document.getElementById("sPl").textContent=v.filter(([x,s])=>s===1).length;
  document.getElementById("sDn").textContent=v.filter(([x,s])=>s===2&&x.hm!==9).length;
  document.getElementById("sRd").textContent=v.filter(([x,s])=>s===2&&x.hm===9).length;
  document.getElementById("sUx").textContent=v.filter(([x,s])=>s===3).length;
  document.getElementById("fWarn").innerHTML=warn.map(w=>`<li>${esc(w)}</li>`).join("");
  document.getElementById("qOwe").value=S.qd.owe;document.getElementById("qPaid").textContent=S.qd.paid;
  const rem=Math.max(0,S.qd.owe-S.qd.paid),dl=RSTART?diff(today(),RSTART):0;
  document.getElementById("qMsg").textContent=S.qd.owe?(rem===0?t("qMsgOk"):fill(dl>0&&rem>dl?t("qMsgLate"):t("qMsgLeft"),{n:rem,d:Math.max(0,dl)})):""}
document.getElementById("calWrap").addEventListener("click",e=>{const b=e.target.closest("[data-f]");if(!b)return;const k=b.dataset.f,x=infoOf(k),s=S.fast[k]||0;
  const nx=x.hm===9?{0:2,2:3,3:0}[s]:{0:1,1:2,2:0}[s];if(nx)S.fast[k]=nx;else delete S.fast[k];
  const r=dayRec(k);const cid=x.hm===9?"rfast":"fast";if(nx===2)r.c[cid]=1;else delete r.c[cid];
  save();renderFast();renderToday();document.querySelector(`[data-f="${k}"]`)?.focus()});
function autoFill(fn){const t0=today();DAYS.filter(x=>x.hm!==9&&x.d>=t0).forEach((x,i)=>{if(S.fast[x.k]===2)return;if(fn(x,i))S.fast[x.k]=1});save();renderFast();renderToday()}
document.getElementById("aMK").onclick=()=>autoFill(x=>[1,4].includes(x.d.getDay()));
document.getElementById("aBidh").onclick=()=>autoFill(x=>x.hd>=13&&x.hd<=15);
document.getElementById("aDaud").onclick=()=>autoFill((x,i)=>i%2===0);
document.getElementById("aClr").onclick=()=>{for(const k in S.fast)if(S.fast[k]===1)delete S.fast[k];save();renderFast();renderToday()};
document.getElementById("qOwe").oninput=e=>{S.qd.owe=Math.max(0,Math.min(60,+e.target.value||0));save();renderFast();renderToday()};
document.getElementById("qAdd").onclick=()=>{S.qd.paid=Math.min(S.qd.owe,S.qd.paid+1);const r=dayRec(keyOf(today()));r.c.qadha=1;save();renderFast();renderToday()};
document.getElementById("qMin").onclick=()=>{S.qd.paid=Math.max(0,S.qd.paid-1);save();renderFast()};

/* ---------- dzikir ---------- */
let mode=dzAuto();
const dzItems=()=>DZ.filter(d=>d.m==="b"||d.m===mode);
const pick=(v)=>typeof v==="object"?v[mode]:v;
function renderDz(){const r=dayRec(keyOf(today()));document.getElementById("mP").setAttribute("aria-pressed",mode==="p");document.getElementById("mS").setAttribute("aria-pressed",mode==="s");
  const it=dzItems();let done=0;
  document.getElementById("dzList").innerHTML=it.map(d=>{const c=r.dz[mode+d.id]||0,ok=c>=d.n;if(ok)done++;
    return`<article class="card${ok?" done":""}"><h3>${esc(L(d.h))}</h3><div class="ar">${esc(pick(d.ar)).replace(/\n/g,"<br>")}</div><div class="lat">${esc(pick(d.la))}</div>
    <details><summary>${S.lang==="id"?"Arti & keutamaan":"Meaning & virtue"}</summary><p style="margin:6px 0">${esc(L(d.tr))}</p></details><div class="src">${esc(d.src)}</div>
    <div class="foot"><button class="tap" data-dz="${d.id}">${ok?"✓ ":""}${c} / ${d.n}</button><button class="btn" data-dzr="${d.id}" aria-label="${t("reset")}">↺</button></div></article>`}).join("");
  document.getElementById("dzBar").style.width=Math.round(done/it.length*100)+"%";
  const ck=mode==="p"?"dzp":"dzs";const all=done===it.length;if(all&&!r.c[ck]){r.c[ck]=1;save();renderToday()}}
document.getElementById("dzList").addEventListener("click",e=>{const r=dayRec(keyOf(today()));const a=e.target.closest("[data-dz]"),b=e.target.closest("[data-dzr]");
  if(a){const d=DZ.find(x=>x.id===a.dataset.dz),k=mode+d.id;r.dz[k]=Math.min(d.n,(r.dz[k]||0)+1);try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}save();renderDz();document.querySelector(`[data-dz="${d.id}"]`)?.focus()}
  if(b){delete r.dz[mode+b.dataset.dzr];save();renderDz()}});
document.getElementById("mP").onclick=()=>{mode="p";renderDz()};document.getElementById("mS").onclick=()=>{mode="s";renderDz()};
document.getElementById("dzReset").onclick=()=>{const r=dayRec(keyOf(today()));for(const k in r.dz)if(k[0]===mode)delete r.dz[k];save();renderDz()};

/* ---------- sedekah ---------- */
const money=n=>S.cur+" "+(+n).toLocaleString(S.lang==="id"?"id-ID":"en-GB",{maximumFractionDigits:2});
function renderSed(){const seasonStart=DAYS[0]?.k||"0";const ent=S.sed.filter(e=>e.k>=seasonStart);
  document.getElementById("sTot").textContent=money(ent.reduce((a,e)=>a+e.a,0));
  const ds=new Set(S.sed.map(e=>e.k));document.getElementById("sDays").textContent=new Set(ent.map(e=>e.k)).size;
  let st=0,d=today();if(!ds.has(keyOf(d)))d=add(d,-1);while(ds.has(keyOf(d))){st++;d=add(d,-1)}document.getElementById("sStreak").textContent=st;
  const tk=keyOf(today()),tt=S.sed.filter(e=>e.k===tk).reduce((a,e)=>a+e.a,0);document.getElementById("sToday").textContent=tt?money(tt):"–";
  const sums=[];for(let i=29;i>=0;i--){const k=keyOf(add(today(),-i));sums.push([k,S.sed.filter(e=>e.k===k).reduce((a,e)=>a+e.a,0)])}
  const mx=Math.max(1,...sums.map(s=>s[1]));document.getElementById("sBars").innerHTML=sums.map(([k,v])=>`<i class="${v?"y":""}" style="height:${Math.max(3,v/mx*100)}%" title="${esc(k)}: ${esc(money(v))}"></i>`).join("");
  const rec=[...S.sed].sort((a,b)=>b.k.localeCompare(a.k)||b.t-a.t).slice(0,12);
  document.getElementById("sLog").innerHTML=rec.length?rec.map(e=>`<li><span><b>${esc(money(e.a))}</b> <span class="mute">· ${esc(gfmt(fromKey(e.k),{day:"numeric",month:"short"}))}${e.n?" · "+esc(e.n):""}</span></span><button data-del="${e.t}" aria-label="${t("del")}">✕</button></li>`).join(""):`<li class="mute">${t("noSed")}</li>`;
  document.getElementById("sQuick").textContent=t("quick")+" · "+money(S.defAmt);
  if(!document.getElementById("sDate").value)document.getElementById("sDate").value=tk}
function addSed(k,a,n){S.sed.push({k,a:+a,n:n||"",t:Date.now()});if(k===keyOf(today()))dayRec(k).c.sed=1;save();renderSed();renderToday()}
document.getElementById("sQuick").onclick=()=>addSed(keyOf(today()),S.defAmt,"");
document.getElementById("sForm").onsubmit=e=>{e.preventDefault();const a=+document.getElementById("sAmt").value,k=document.getElementById("sDate").value;if(!(a>0)||!k)return;addSed(k,a,document.getElementById("sNote").value.trim());document.getElementById("sAmt").value="";document.getElementById("sNote").value=""};
document.getElementById("sLog").addEventListener("click",e=>{const b=e.target.closest("[data-del]");if(!b)return;S.sed=S.sed.filter(x=>String(x.t)!==b.dataset.del);(S.del=S.del||[]).push(+b.dataset.del);save();renderSed()});

/* ---------- quran ---------- */
function renderQ(){const q=qNeed();document.getElementById("qNeed").textContent=q.left?q.need:"✓";
  document.getElementById("qRead").textContent=q.read;document.getElementById("qLeft").textContent=q.left;document.getElementById("qDaysL").textContent=q.dl;
  document.getElementById("qKh").textContent=Math.floor(q.read/604)+" / "+S.q.t;
  document.getElementById("qTarget").value=S.q.t;document.getElementById("qBy").value=S.q.by;
  const inp=document.getElementById("qToday");if(document.activeElement!==inp)inp.value=S.q.log[keyOf(today())]||"";
  const cur=Math.min(S.q.t,Math.floor(q.read/604)+1),pg=q.read-(cur-1)*604;
  document.getElementById("qJuzL").textContent=t("juz")+cur;
  document.getElementById("qJuz").innerHTML=Array.from({length:30},(_,i)=>{const f=Math.max(0,Math.min(1,(pg-i*20.13)/20.13));return`<div title="Juz ${i+1}" style="height:28px;border-radius:6px;background:linear-gradient(to top,var(--acc) ${f*100}%,var(--soft) 0);display:grid;place-items:center;font-size:13px;font-weight:600">${i+1}</div>`}).join("")}
function setPages(n){const k=keyOf(today());S.q.log[k]=Math.max(0,Math.min(604,n));const q=qNeed();if(S.q.log[k]>=q.need&&S.q.log[k]>0)dayRec(k).c.quran=1;save();renderQ();renderToday()}
document.getElementById("qToday").oninput=e=>setPages(+e.target.value||0);
document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>setPages((+S.q.log[keyOf(today())]||0)+(+b.dataset.add)));
document.getElementById("qTarget").onchange=e=>{S.q.t=+e.target.value;save();renderQ();renderToday()};
document.getElementById("qBy").onchange=e=>{S.q.by=e.target.value;save();renderQ();renderToday()};

/* ---------- guide ---------- */
function renderGuide(){const card=(a,x)=>`<div class="card${x?" x":""}"><b>${esc(L(a[0]))}</b><span class="src">${esc(L(a[1]))}</span></div>`;
  let h=G.map(g=>`<div class="gmon"><h3>${esc(t("hm")[g.hm-1])}</h3><p class="mute">${esc(L(g.d))}</p><div class="gl">${g.do.map(a=>card(a)).join("")}</div>
   <div class="gx">${S.lang==="id"?"Perlu diwaspadai":"Be careful with"}</div><div class="gl">${g.no.map(a=>card(a,1)).join("")}</div></div>`).join("");
  h+=`<div class="gmon"><h3>${S.lang==="id"?"Doa-doa pilihan":"Selected du'as"}</h3><div class="doa">${DOA.map(d=>`<div class="card${d.weak?" x":""}"><b>${esc(L(d.h))}</b><div class="ar">${esc(d.ar)}</div><div class="lat mute" style="font-style:italic">${esc(d.la)}</div><p style="margin:6px 0">${esc(L(d.tr))}</p><div class="src">${esc(d.src)}</div></div>`).join("")}</div></div>`;
  h+=`<p class="src">${S.lang==="id"?"Nomor hadits mengikuti penomoran umum (Fuad Abdul Baqi untuk Bukhari & Muslim). Aplikasi ini alat bantu, bukan fatwa; perbedaan pendapat ulama yang mu'tabar perlu dihormati.":"Hadith numbers follow common numbering (Fu'ad 'Abd al-Baqi for Bukhari & Muslim). This app is a helper, not a fatwa; respect valid scholarly differences."}</p>`;
  document.getElementById("guideWrap").innerHTML=h}

/* ---------- settings ---------- */
function renderSet(){document.getElementById("off").value=S.off;document.getElementById("cur").value=S.cur;document.getElementById("defAmt").value=S.defAmt;document.getElementById("bk").value=JSON.stringify({s:S,j:J})}
document.getElementById("off").onchange=e=>{S.off=+e.target.value;save();build();renderAll()};
document.getElementById("cur").oninput=e=>{S.cur=e.target.value.slice(0,5);save();renderSed()};
document.getElementById("defAmt").oninput=e=>{S.defAmt=Math.max(0,+e.target.value||0);save();renderSed()};
const bkMsg=m=>document.getElementById("bkMsg").textContent=m;
document.getElementById("bkCopy").onclick=async()=>{const ta=document.getElementById("bk");ta.value=JSON.stringify({s:S,j:J});try{await navigator.clipboard.writeText(ta.value);bkMsg(t("copied"))}catch(e){ta.select();bkMsg(t("copyFail"))}};
function adopt(o,oj){FORCE=MODE==="cloud";S=Object.assign(DEF(),o,{lang:o.lang||S.lang});save();if(oj&&typeof oj==="object")for(const k in oj){J[k]=oj[k];saveJ(k)}build();renderAll()}
document.getElementById("bkLoad").onclick=()=>{try{let o=JSON.parse(document.getElementById("bk").value),oj=null;if(o&&o.s){oj=o.j;o=o.s}if(!o||typeof o!=="object"||!o.days)throw 0;adopt(o,oj);bkMsg(t("restored"))}catch(e){bkMsg(t("badCode"))}};
let armed=0;document.getElementById("bkReset").onclick=e=>{if(!armed){armed=1;e.target.textContent=t("sure");setTimeout(()=>{armed=0;e.target.textContent=t("resetAll")},4000);return}
  const lang=S.lang;FORCE=MODE==="cloud";S=Object.assign(DEF(),{lang});save();for(const k of Object.keys(J)){delete J[k];saveJ(k)}armed=0;build();renderAll();bkMsg(t("cleared"))};

/* ---------- account & welcome ---------- */
const DSCOPE="https://www.googleapis.com/auth/drive.appdata";
let tokenClient=null;
const gisReady=()=>window.google&&google.accounts&&google.accounts.oauth2;
function initGis(){if(tokenClient||!CFG.googleClientId||!gisReady())return;
  tokenClient=google.accounts.oauth2.initTokenClient({client_id:CFG.googleClientId,scope:DSCOPE+" openid profile email",callback:onToken,
    error_callback:()=>{setSync(MODE==="cloud"?"auth":"");renderWel()}})}
function signIn(){initGis();if(!tokenClient){document.getElementById("wNote").textContent=t("gNotReady");openWel();return}
  const o={prompt:GUSER?"":"consent"};if(GUSER&&GUSER.email)o.login_hint=GUSER.email;tokenClient.requestAccessToken(o)}
async function onToken(resp){if(!resp||resp.error){setSync(MODE==="cloud"?"auth":"");return}
  if(!google.accounts.oauth2.hasGrantedAllScopes(resp,DSCOPE)){document.getElementById("wNote").textContent=t("gNeedDrive");openWel();return}
  TOKEN=resp.access_token;TEXP=Date.now()+(+resp.expires_in||3600)*1000;
  let info=null;try{info=await(await api("https://www.googleapis.com/oauth2/v3/userinfo")).json()}catch(e){}
  if(!info||!info.sub){setSync("err");return}
  const same=GUSER&&GUSER.sub===info.sub;GUSER={sub:info.sub,name:info.given_name||info.name||"",email:info.email||""};lsSet(GKEY,JSON.stringify(GUSER));
  if(!same||MODE!=="cloud"){const lang=S.lang;MODE="cloud";FILEID=null;REMOTE_MT=null;
    S=Object.assign(DEF(),parse(lsGet(KEY+ck()),{}),lsGet(KEY+ck())?{}:{lang});J=parse(lsGet(JKEY+ck()),{});
    canMigrate=guestHasData();build();renderAll()}
  await syncNow();renderWel()}
function signOut(){try{if(TOKEN&&gisReady())google.accounts.oauth2.revoke(TOKEN,()=>{})}catch(e){}
  if(GUSER){lsDel(KEY+":g:"+GUSER.sub);lsDel(JKEY+":g:"+GUSER.sub)}lsDel(GKEY);
  const lang=S.lang;GUSER=null;TOKEN=null;MODE="local";FILEID=null;REMOTE_MT=null;SYNC="";canMigrate=false;
  S=Object.assign(DEF(),parse(lsGet(KEY),{}),{lang});J=parse(lsGet(JKEY),{});build();renderAll()}
function renderAcct(){const b=document.getElementById("acct"),tx=document.getElementById("acctTxt"),cloud=MODE==="cloud";
  b.classList.toggle("on",cloud&&SYNC==="ok");b.classList.toggle("ld",cloud&&SYNC!=="ok");
  tx.textContent=cloud?(GUSER.name||GUSER.email)+" · "+(SYNC==="saving"?t("saving"):SYNC==="err"?t("saveErr"):SYNC==="auth"?t("tapSync"):t("syncOk")):(S.nick?S.nick+" · ":"")+t("aGuest");
  if(!document.getElementById("wel").hidden)renderWel();jStatus()}
function renderWel(){const st=document.getElementById("wStat"),cloud=MODE==="cloud",cfg=!!CFG.googleClientId;
  document.getElementById("wid").setAttribute("aria-pressed",S.lang==="id");document.getElementById("wen").setAttribute("aria-pressed",S.lang==="en");
  let h;if(cloud)h=`<b>${esc(fill(t("aCloud"),{n:GUSER.name||GUSER.email}))}</b>${esc(GUSER.email)}<br>${esc(SYNC==="auth"?t("aAuthL"):t("aCloudL"))}`;
  else if(!cfg)h=`<b>${esc(t("aGuestT"))}</b>${esc(t("aNoCfg"))}`;
  else h=`<b>${esc(t("aGuestT"))}</b>${esc(t("aGuestL"))}`;
  st.innerHTML=h;
  const g=document.getElementById("wGoogle");g.hidden=!cfg||(cloud&&SYNC!=="auth");g.textContent=cloud?t("syncNow"):t("gSignIn");
  document.getElementById("wOut").hidden=!cloud;
  document.getElementById("wNickL").hidden=cloud;const n=document.getElementById("wNick");if(document.activeElement!==n)n.value=S.nick||"";
  document.getElementById("wMig").hidden=!(cloud&&canMigrate&&hasToken());
  const go=document.getElementById("wGo");go.textContent=cloud?t("cont"):(lsGet(SEEN)?t("cont"):t("guestGo"));go.classList.toggle("p",cloud||!cfg)}
function openWel(){document.getElementById("wel").hidden=false;renderWel()}
document.getElementById("acct").onclick=()=>{if(MODE==="cloud"&&SYNC==="auth")signIn();else openWel()};
document.getElementById("wGoogle").onclick=signIn;
document.getElementById("wOut").onclick=()=>{signOut();renderWel()};
document.getElementById("wGo").onclick=()=>{lsSet(SEEN,"1");document.getElementById("wel").hidden=true;renderAll()};
document.getElementById("wNick").oninput=e=>{S.nick=e.target.value.slice(0,30);save();renderHero();renderAcct()};
document.getElementById("wid").onclick=()=>{S.lang="id";save();renderAll()};document.getElementById("wen").onclick=()=>{S.lang="en";save();renderAll()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!document.getElementById("wel").hidden&&lsGet(SEEN))document.getElementById("wel").hidden=true});
document.getElementById("wMig").onclick=()=>{const g=parse(lsGet(KEY),null),gj=parse(lsGet(JKEY),{});if(!g)return;
  merge(Object.assign({},g,{t:0}),gj);save();for(const k in gj)saveJ(k);canMigrate=false;renderAll();document.getElementById("wNote").textContent=t("migrated")};
const guestHasData=()=>{const g=parse(lsGet(KEY),null),gj=parse(lsGet(JKEY),{});return!!((g&&(Object.keys(g.days||{}).length||Object.keys(g.fast||{}).length||(g.sed||[]).length))||Object.keys(gj).length)};
function connect(){if(!CFG.googleClientId)return;let n=0;const iv=setInterval(()=>{if(gisReady()||++n>40){clearInterval(iv);initGis()}},250)}

/* ---------- language ---------- */
function applyLang(){document.documentElement.lang=S.lang;document.querySelectorAll("[data-i]").forEach(el=>{const v=t(el.dataset.i);if(typeof v==="string")el.textContent=v});
  document.getElementById("lid").setAttribute("aria-pressed",S.lang==="id");document.getElementById("len").setAttribute("aria-pressed",S.lang==="en");document.title=t("brand")}
document.getElementById("lid").onclick=()=>{S.lang="id";save();renderAll()};document.getElementById("len").onclick=()=>{S.lang="en";save();renderAll()};

function renderAll(){applyLang();renderAcct();renderHero();renderToday();renderHome();renderJr();renderJList();renderHist();renderFast();renderDz();renderSed();renderQ();renderGuide();renderSet()}
{const gl=document.getElementById("ghLink");if(CFG.repoUrl&&/^https:\/\//.test(CFG.repoUrl))gl.href=CFG.repoUrl;else gl.hidden=true}
if(!HF){document.getElementById("phaseSub").textContent="Browser ini tidak mendukung kalender Hijriah. / This browser lacks Hijri calendar support."}
else{build();renderAll();route();if(!lsGet(SEEN))openWel();connect();if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{})}
}
