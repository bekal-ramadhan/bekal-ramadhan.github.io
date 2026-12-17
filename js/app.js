/* Bekal Ramadhan — app logic. MIT License. */
{
/* ---------- storage & Google Drive sync ---------- */
const CFG=window.BEKAL_CONFIG||{};
const KEY="bekalRamadhan.v1",JKEY=KEY+".j",SEEN=KEY+".seen",GKEY=KEY+".google";
const DEF=()=>({lang:"id",off:0,cur:"Rp",defAmt:10000,days:{},fast:{},qd:{owe:0,paid:0},sed:[],del:[],q:{t:1,by:"ram",log:{}},nick:"",t:0});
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
    m.days=Object.assign({},other.days,base.days);m.fast=Object.assign({},other.fast,base.fast);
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
const VIEWS=["today","jurnal","fasting","dzikir","sedekah","quran","guide","settings"];
function route(){const v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):"today";
  for(const x of VIEWS)document.getElementById("v-"+x).classList.toggle("on",x===v);
  document.querySelectorAll(".tabs a").forEach(a=>{if(a.dataset.v===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")})}
addEventListener("hashchange",()=>{route();scrollTo({top:document.querySelector(".tabs").offsetTop-60})});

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
function itemsFor(k){const x=infoOf(k),d=fromKey(k);let a=[...CHK];
  if(x&&x.hm===9){a=[CHK_RAM[0],CHK_RAM[1],...CHK.slice(0,5),CHK_RAM[2],CHK_RAM[3],CHK_RAM[4],CHK[5],CHK[6],CHK[7]];if(x.hd>=21)a.push(CHK_LAST)}
  else{if(S.fast[k]||sunnahDay(x||{d,hm:0,hd:hij(d).d}))a.unshift(CHK_FAST);if(S.qd.owe-S.qd.paid>0)a.push(CHK_QADHA)}
  if(d.getDay()===5)a.push({id:"kahfi",t:{id:I.id.kahfi,en:I.en.kahfi},s:{id:I.id.kahfiS,en:I.en.kahfiS}});
  return a}
function renderFri(){const k=viewKey,d=fromKey(k),el=document.getElementById("friday"),now=new Date();
  const fri=d.getDay()===5,thuNight=k===keyOf(today())&&d.getDay()===4&&now.getHours()>=18;
  if(!fri&&!thuNight){el.hidden=true;return}el.hidden=false;
  const fk=fri?k:keyOf(add(d,1)),done=!!(S.days[fk]&&S.days[fk].c.kahfi);
  el.innerHTML=`<div><h3>${esc(fri?t("friT"):t("friT0"))}</h3><ul>${t("friL").map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div><button class="btn${done?" ok":""}" id="friBtn" data-k="${fk}">${esc(done?"✓ "+t("friDone"):t("friBtn"))}</button>`}
document.getElementById("friday").addEventListener("click",e=>{const b=e.target.closest("#friBtn");if(!b)return;const r=dayRec(b.dataset.k);if(r.c.kahfi)delete r.c.kahfi;else r.c.kahfi=1;save();renderToday()});
let doaShift=0;
function renderDoa(){const k=viewKey,d=fromKey(k),x=infoOf(k);const base=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
  let main=DUA[((base+doaShift)%DUA.length+DUA.length)%DUA.length],lbl=t("doaL"),extra="";
  if(x&&x.hm===9&&x.hd>=20&&!doaShift){main=DOA[2];lbl=t("doaLQ")}
  if(x&&x.hm===9)extra=`<p class="src" style="margin-top:10px"><b style="display:inline">${esc(t("doaIftar"))}:</b> <span class="ar" style="font-size:20px">${esc(DOA[1].ar)}</span><br>${esc(DOA[1].la)} (${esc(DOA[1].src)})</p>`;
  if(d.getDay()===5)extra+=`<p class="src">${esc(t("doaFri"))}</p>`;
  document.getElementById("doaToday").innerHTML=`<div class="lbl"><span>${esc(lbl)}</span><button id="doaNext">${esc(t("doaNext"))} ›</button></div><div class="ar">${esc(main.ar)}</div><div class="lat">${esc(main.la)}</div><p>${esc(L(main.tr))}</p><div class="src">${esc(main.src)}</div>${extra}`}
document.getElementById("doaToday").addEventListener("click",e=>{if(e.target.closest("#doaNext")){doaShift++;renderDoa()}});
/* journal */
const jEntry=k=>J[k]||{mood:"",a:{}};
function renderJr(force){const k=viewKey,box=document.getElementById("jr");
  if(!force&&box.contains(document.activeElement)&&box.dataset.k===k&&document.activeElement.tagName==="TEXTAREA")return;
  box.dataset.k=k;const e=jEntry(k);
  document.getElementById("jrT").textContent=k===keyOf(today())?t("jrT"):t("jrOther")+gfmt(fromKey(k),{day:"numeric",month:"long"});
  document.getElementById("moods").innerHTML=MOODS.map(m=>`<button data-m="${m}" aria-pressed="${e.mood===m}">${esc(t("moods")[m])}</button>`).join("");
  document.getElementById("jQ").innerHTML=promptsFor(k).map(p=>`<label><span>${esc(S.lang==="id"?p[1]:p[2])}</span><textarea data-q="${p[0]}">${esc(e.a[p[0]]||"")}</textarea></label>`).join("");
  jStatus()}
function jStatus(){const e=J[viewKey];document.getElementById("jStat").textContent=e&&e.t?(MODE==="cloud"?(SYNC==="saving"?t("saving"):SYNC==="err"?t("saveErr"):t("saved")):t("savedDev"))+" · "+new Date(e.t).toLocaleTimeString(S.lang==="id"?"id-ID":"en-GB",{hour:"2-digit",minute:"2-digit"}):""}
function setJ(k,fn){const e=JSON.parse(JSON.stringify(jEntry(k)));fn(e);e.t=Date.now();e.k=k;J[k]=e;saveJ(k);jStatus();renderJList()}
document.getElementById("moods").addEventListener("click",ev=>{const b=ev.target.closest("[data-m]");if(!b)return;const k=viewKey;setJ(k,e=>{e.mood=e.mood===b.dataset.m?"":b.dataset.m});renderJr(true)});
document.getElementById("jQ").addEventListener("input",ev=>{const q=ev.target.dataset.q;if(!q)return;setJ(viewKey,e=>{e.a[q]=ev.target.value})});
function renderJList(){const q=(document.getElementById("jSearch").value||"").toLowerCase();
  const ks=Object.keys(J).filter(k=>{const e=J[k];return e&&(e.mood||Object.values(e.a||{}).some(v=>v))}).sort().reverse();
  const lab=id=>{const all=[...JP.base,...JP.ram,...JP.last,...JP.note];const p=all.find(x=>x[0]===id);return p?(S.lang==="id"?p[1]:p[2]):id};
  const items=ks.filter(k=>!q||JSON.stringify(J[k].a).toLowerCase().includes(q));
  document.getElementById("jList").innerHTML=items.length?items.map(k=>{const e=J[k],d=fromKey(k),h=hij(d);
    return`<article class="card"><div class="top2"><b>${esc(gfmt(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))} · ${h.d} ${esc(t("hm")[h.m-1])}</b><span class="row">${e.mood?`<span class="mood">${esc(t("moods")[e.mood]||"")}</span>`:""}<button class="btn" data-open="${k}">${esc(t("jOpen"))}</button></span></div>
    <dl>${Object.entries(e.a||{}).filter(([,v])=>v).map(([id,v])=>`<div><dt>${esc(lab(id))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></article>`}).join(""):`<p class="mute">${esc(t("jEmpty"))}</p>`}
document.getElementById("jList").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(!b)return;viewKey=b.dataset.open;location.hash="today";renderToday();setTimeout(()=>document.getElementById("jr").scrollIntoView({block:"start"}),50)});
document.getElementById("jSearch").addEventListener("input",renderJList);
document.getElementById("jCopy").onclick=async()=>{const all=[...JP.base,...JP.ram,...JP.last,...JP.note];
  const txt=Object.keys(J).sort().map(k=>{const e=J[k];const body=Object.entries(e.a||{}).filter(([,v])=>v).map(([id,v])=>{const p=all.find(x=>x[0]===id);return"- "+(p?(S.lang==="id"?p[1]:p[2]):id)+": "+v}).join("\n");return body||e.mood?gfmt(fromKey(k),{weekday:"long",day:"numeric",month:"long",year:"numeric"})+(e.mood?" ("+t("moods")[e.mood]+")":"")+"\n"+body:""}).filter(Boolean).join("\n\n");
  const m=document.getElementById("jCopyMsg");try{await navigator.clipboard.writeText(txt);m.textContent=t("copied")}catch(e){m.textContent=t("copyFail")}};
function pctFor(k){const r=S.days[k];if(!r)return 0;const it=itemsFor(k);return it.length?it.filter(i=>r.c[i.id]).length/it.length:0}
function qNeed(){const end=S.q.by==="sya"?(RSTART?add(RSTART,-1):REND):REND;if(!end)return{need:0};
  const read=Object.values(S.q.log).reduce((a,b)=>a+(+b||0),0),goal=S.q.t*604,left=Math.max(0,goal-read),dl=Math.max(1,diff(today(),end)+1);
  const readToday=+S.q.log[keyOf(today())]||0;return{read,left,dl,need:Math.ceil((left+readToday)/dl),goal}}
function renderToday(){const k=viewKey,d=fromKey(k),r=dayRec(k),x=infoOf(k),h=hij(d);
  document.getElementById("todayTitle").textContent=k===keyOf(today())?t("todayTitle"):gfmt(d,{weekday:"long",day:"numeric",month:"long"});
  document.getElementById("todayDate").textContent=gfmt(d,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+" · "+h.d+" "+t("hm")[h.m-1]+" "+h.y+" H";
  document.getElementById("dNext").disabled=k===keyOf(today());
  const qn=qNeed();
  document.getElementById("chkList").innerHTML=itemsFor(k).map(i=>{let s=L(i.s);if(i.id==="quran")s=(S.lang==="id"?"Target: ":"Goal: ")+qn.need+(S.lang==="id"?" halaman hari ini.":" pages today.");
    if(i.id==="fast"&&x&&sunnahDay(x)){const w=[];if([1,4].includes(d.getDay()))w.push(t("mk"));if(x.hd>=13&&x.hd<=15)w.push(t("bidh"));s=w.join(", ")+". "+s}
    return`<li><label><input type="checkbox" data-c="${i.id}" ${r.c[i.id]?"checked":""}><span><b>${esc(L(i.t))}</b><br><span class="src">${esc(s)}</span></span></label></li>`}).join("");
  const it=itemsFor(k),done=it.filter(i=>r.c[i.id]).length,p=it.length?Math.round(done/it.length*100):0;
  document.getElementById("ringArc").setAttribute("stroke-dasharray",p+" 100");document.getElementById("ringTxt").textContent=p+"%";
  document.getElementById("ringLbl").textContent=done+" "+t("of")+" "+it.length;
  const tp=pctFor(keyOf(today()));document.getElementById("cdPct").textContent=Math.round(tp*100)+"%";
  const wk=[];for(let i=6;i>=0;i--){const dd=add(today(),-i),kk=keyOf(dd);wk.push(`<div><i title="${Math.round(pctFor(kk)*100)}%"><s style="height:${Math.round(pctFor(kk)*100)}%"></s></i>${esc(t("mon")[(dd.getDay()+6)%7])}</div>`)}
  document.getElementById("week").innerHTML=wk.join("");
  const ph=x&&x.hm===9&&x.hd>=21?"last":phaseKey();document.getElementById("todayTip").textContent=t("tips")[ph]||t("tips").pre;
  renderFri();renderDoa();renderJr()}
document.getElementById("chkList").addEventListener("change",e=>{const id=e.target.dataset.c;if(!id)return;const r=dayRec(viewKey);if(e.target.checked)r.c[id]=1;else delete r.c[id];
  if(id==="fast"||id==="rfast"){const x=infoOf(viewKey);if(x){if(e.target.checked)S.fast[viewKey]=2;else if(S.fast[viewKey]===2)delete S.fast[viewKey];}}
  save();renderToday();renderFast()});
document.getElementById("dPrev").onclick=()=>{viewKey=keyOf(add(fromKey(viewKey),-1));renderToday()};
document.getElementById("dNext").onclick=()=>{const n=add(fromKey(viewKey),1);if(n<=today()){viewKey=keyOf(n);renderToday()}};

/* ---------- fasting ---------- */
function renderFast(){const tk=keyOf(today()),warn=[];const wrap=document.getElementById("calWrap");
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
let mode=new Date().getHours()<14?"p":"s";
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

function renderAll(){applyLang();renderAcct();renderHero();renderToday();renderJList();renderFast();renderDz();renderSed();renderQ();renderGuide();renderSet()}
{const gl=document.getElementById("ghLink");if(CFG.repoUrl&&/^https:\/\//.test(CFG.repoUrl))gl.href=CFG.repoUrl;else gl.hidden=true}
if(!HF){document.getElementById("phaseSub").textContent="Browser ini tidak mendukung kalender Hijriah. / This browser lacks Hijri calendar support."}
else{build();renderAll();route();if(!lsGet(SEEN))openWel();connect();if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{})}
}
