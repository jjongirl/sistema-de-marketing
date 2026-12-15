import K from "./core.js";
import {traduzir,tr,erroPT} from "./pt.js";
const {formats:F,FAMILIES,engines,convert,detect,targetsFor,optionsFor,savePlan,zipFiles,unzipSync,isReadable,isWritable,baseName,extOf,stats}=K;
traduzir(F,FAMILIES);
/* one conversion at a time: stopping one shuts its converter down, which would strand any other using it */
let line=Promise.resolve();
const solo=(a,path,o,hooks,signal,sib)=>{const r=line.then(()=>{if(signal&&signal.aborted)throw new Error("Cancelled");return Promise.race([convert(a,path,o,hooks,signal,sib),new Promise((_,no)=>signal&&signal.addEventListener("abort",()=>no(new Error("Cancelled")),{once:true}))])});line=r.catch(()=>{});return r};
addEventListener("unhandledrejection",e=>{if(e.reason&&e.reason.message==="Cancelled")e.preventDefault()});
const $=s=>document.querySelector(s);
const h=(t,a={},...kids)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a||{})){if(v==null||v===false)continue;if(k==="text")e.textContent=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v)}e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e};
const size=n=>n<1e3?n+" B":n<1e6?(n/1e3).toFixed(n<1e4?1:0)+" KB":n<1e9?(n/1e6).toFixed(n<1e7?1:0)+" MB":(n/1e9).toFixed(2)+" GB";
const ext=id=>F[id]?F[id].ext[0]:id, fam=id=>F[id]?F[id].family:"text", plural=(n,w)=>`${n} ${w}${n===1?"":"s"}`;

/* colour of each poster: [ground, dark lettering?] */
const DARK="#1c1a10";
const TONE={pdf:"#e5472f",html:"#6a4ac7",md:"#2b3136",epub:"#0c8b99",txt:["#b9c1c7","#15161a"],png:["#f08fb4","#2d0616"],docx:"#2b5bd7",odt:["#8fb8f0","#081c3d"],rtf:["#e9c9a8","#33200b"],xlsx:"#16825a",pptx:["#f08a1d","#2a1400"],csv:["#a2c22e","#172000"],jpg:["#f6c02c","#2a1d00"],json:"#8a3b12",svg:["#ff9d7a","#3a0f00"],webp:["#8fd0e8","#05283a"],gif:"#b8256e",zip:"#6b4a2b",tiff:["#c9b3f2","#1f0d45"],bmp:["#b9c1c7","#15161a"],avif:"#0c8b99",ico:"#2b3136",ods:["#8fd6b0","#04291a"],wav:"#e5472f",mp3:"#6a4ac7",flac:["#f08a1d","#2a1400"],m4a:["#f6c02c","#2a1d00"],ogg:"#0c8b99",opus:["#8fd0e8","#05283a"],aiff:"#2b5bd7",caf:"#16825a",au:"#2b3136",mp4:"#2b5bd7",kml:["#f6c02c","#2a1d00"],kmz:["#f08a1d","#2a1400"],gpx:"#16825a",topojson:"#0c8b99",geojsonl:["#8fd0e8","#05283a"]};
const FAMTONE={image:["#f3a6c0","#2d0616"],document:"#2f5fa8",sheet:"#16825a",slides:["#f08a1d","#2a1400"],data:"#7b3fa8",audio:"#c02a68",video:"#0b7a75",archive:"#6b4a2b",model:"#44566a",font:["#f2cf3b",DARK],geo:["#8fc25a","#142400"],pim:"#1577b0",text:"#3f464d"};
const tone=id=>{const t=TONE[id]||FAMTONE[fam(id)]||"#3f464d";const[c,on]=Array.isArray(t)?t:[t,"#fff"];return`--c:${c};--on:${on}`};
const WHY={pdf:"Fica igual em qualquer tela",html:"Um arquivo só, abre em qualquer navegador",md:"Para wikis, repositórios e o Claude",epub:"Para celulares e e-readers",txt:"Só o texto",png:"Uma imagem nítida",docx:"Para editar no Word",odt:"Para editar no LibreOffice",rtf:"Abre em qualquer editor de texto",xlsx:"Para editar no Excel",pptx:"Para apresentar no PowerPoint",csv:"Abre em qualquer planilha",jpg:"Uma imagem leve para compartilhar",webp:"Uma imagem leve para sites",gif:"Toca em qualquer lugar",svg:"Nítido em qualquer tamanho",json:"Para código e ferramentas de dados",mp3:"Toca em qualquer aparelho",wav:"Som em qualidade total",mp4:"Toca em qualquer aparelho",webm:"Vídeo leve para sites",zip:"Tudo em um arquivo só"};
const WANT="pdf jpg png docx xlsx csv mp4 mp3 zip webp txt md html json gif wav svg pptx glb stl webm m4a epub tiff ttf woff2 geojson ics vcf srt vtt yaml xml odt ods rtf".split(" ");
const DOCS="pdf html docx md epub txt png".split(" ");
const IMG={png:"image/png",jpg:"image/jpeg",webp:"image/webp",gif:"image/gif",bmp:"image/bmp",avif:"image/avif",svg:"image/svg+xml",ico:"image/x-icon"};
const AUD={wav:"audio/wav",mp3:"audio/mpeg",ogg:"audio/ogg",opus:"audio/ogg",flac:"audio/flac",m4a:"audio/mp4",aac:"audio/aac"}, VID={mp4:"video/mp4",webm:"video/webm"};
const TEXT=new Set("txt md csv tsv json xml yaml srt vtt ics vcf geojson tex rst toml ini sql obj css gpx kml".split(" "));
const SAMPLES=[["operations-report.md","Relatório","md"],["service-agreement.pdf","Contrato","pdf"],["sales-pipeline.csv","Planilha","csv"],["lobby-mural.jpg","Foto","jpg"],["wayfinding-mark.svg","Logo","svg"],["screen-recording.mp4","Vídeo","mp4"],["voice-memo.mp3","Áudio","mp3"],["mounting-bracket.step","Peça 3D (CAD)","step",".txt"],["finance-team.ics","Agenda","ics",".txt"],["site-visit-route.gpx","Rota de GPS","gpx",".xml"]];

/* set a format's name to the poster's full width */
const ruler=h("span",{style:'position:absolute;visibility:hidden;white-space:nowrap;font:900 100px/1 var(--s-fonte,sans-serif)',"aria-hidden":true});document.body.append(ruler);
const fits=new Map;
function fit(word){if(fits.has(word))return fits.get(word);ruler.textContent=word;const at=w=>{ruler.style.fontStretch=w+"%";return ruler.offsetWidth};const goal=215;let lo=50,hi=150;if(at(150)<=goal)lo=150;else if(at(50)<goal)for(let i=0;i<8;i++){const m=(lo+hi)/2;at(m)<goal?lo=m:hi=m}const r=[lo,Math.min(1,goal/at(lo))];fits.set(word,r);return r}
const word=id=>{const w=ext(id),e=h("div",{class:"word",text:w,"aria-hidden":true});const set=()=>{const[s,k]=fit(w);e.style.fontStretch=s+"%";e.style.setProperty("--k",k)};set();e.refit=set;return e};
const tile=id=>{const w=id?ext(id):"?";const e=h("span",{class:"tile",style:tone(id||"txt"),text:w});e.style.fontStretch=w.length>3?"60%":"85%";if(w.length>5)e.style.fontSize="10px";return e};
document.fonts.ready.then(()=>{fits.clear();for(const e of document.querySelectorAll(".word"))e.refit&&e.refit()}).catch(()=>{});

let tt;function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,5200)}
const dl=window.claude&&window.claude.use?window.claude.use("downloads").catch(()=>null):Promise.resolve(null);
async function save(files,name,btn){const p=savePlan(files,name),data=p.bytes||zipFiles(p.files),d=await Promise.race([dl,new Promise(r=>setTimeout(()=>r(null),1500))]);
  try{if(btn)btn.disabled=true;if(d){await d.save({filename:p.name,data:new Blob([data])});toast(`${p.name} salvo`)}
    else{const a=h("a",{href:URL.createObjectURL(new Blob([data])),download:p.name});document.body.append(a);a.click();a.remove();toast(`Salvando ${p.name}`)}}
  catch(e){const c=e&&e.code;toast(c==="declined"?"Não foi salvo. Aperte Salvar de novo quando quiser.":c==="rate_limited"?"Outro salvamento ainda está aberto. Termine esse e tente de novo.":c==="too_large"?"Este arquivo é grande demais para salvar daqui.":c==="host_unavailable"?"Este app não consegue salvar arquivos. Abra a página no navegador de um computador para salvar.":"Salvar não está disponível nesta tela.")}
  finally{if(btn)btn.disabled=false}}
const merge=list=>{const seen=new Set;return list.map(f=>{let n=f.name,i=2;while(seen.has(n.toLowerCase()))n=f.name.replace(/(\.[^.]+)?$/,`-${i++}$1`);seen.add(n.toLowerCase());return{...f,name:n}})};

/* files */
let files=[],cur=null,touched=false;
const LEADS=new Set(["shp","obj","gltf","pfb","pfa","mif","fbx","dae"]),SIDE=/\.(mtl|bin|shx|prj|cpg|sbn|sbx|qix|afm|pfm|mid)$/i;
const guess=d=>{if(!d)return null;for(const c of d.candidates)if(isReadable(c.id)&&c.score>=.45)return c.id;return d.format||null};
const src=f=>f.format&&isReadable(f.format)?f.format:F.file&&isReadable("file")?"file":null;
async function add(list,sample){let got;try{got=await Promise.all([...list].map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})))}catch{return toast("Não foi possível ler esse arquivo.")}
  const stem=f=>f.name.toLowerCase().replace(/\.[^.]+$/,""),det=new Map(got.map(f=>[f,f.bytes.length?detect(f.bytes,f.name):null])),leads=got.filter(f=>LEADS.has(guess(det.get(f))));let first;
  for(const f of got){if(!f.bytes.length){toast(`${f.name} está vazio.`);continue}
    const g=guess(det.get(f)),lead=leads.find(l=>l!==f&&(stem(l)===stem(f)||SIDE.test(f.name))&&!LEADS.has(g));
    if(lead&&(stem(lead)===stem(f)||!isReadable(g||"")))continue;
    const n={name:f.name,bytes:f.bytes,format:g,siblings:got.filter(x=>x!==f),jobs:new Map,skip:new Set,sample};files.push(n);first||=n}
  if(first){for(const f of files.filter(f=>f.sample&&f!==first))drop(f);cur=first}draw()}
function drop(f){for(const j of f.jobs.values())j.stop();bt.rows.delete(f);files=files.filter(x=>x!==f);if(cur===f)cur=files.at(-1)||null}
async function sample([name,,,tail],quiet){try{const r=await fetch(new URL("s/"+name+(tail||""),document.baseURI));if(!r.ok)throw 0;const b=await r.arrayBuffer();if(quiet&&touched)return;await add([new File([b],name)],name)}catch{if(!quiet)toast("Não foi possível carregar o exemplo.")}}

function drawSide(){$("#open").hidden=!files.length;
  $("#files").replaceChildren(...files.map(f=>h("div",{class:"file"},h("button",{type:"button","aria-pressed":String(f===cur),title:f.name,onclick:()=>{cur=f;draw()}},tile(f.format),h("span",{},h("b",{text:f.name}),h("small",{class:bt.rows.get(f)&&bt.rows.get(f).state==="fail"?"bad":null,text:`${F[f.format]?F[f.format].name:"Não reconhecido"}, ${size(f.bytes.length)}${stat(f)}`}))),h("button",{type:"button",class:"x","aria-label":`Remover ${f.name}`,onclick:()=>{touched=true;drop(f);draw()}},"×"))));
  $("#examples").replaceChildren(...SAMPLES.filter(s=>isReadable(s[2])).map(s=>h("button",{type:"button","aria-pressed":String(!!cur&&cur.sample===s[0]),onclick:()=>{touched=true;sample(s)}},h("i",{style:tone(s[2])}),s[1])));
  drawBatch()}

function rank(from){const a=fam(from),docish=["document","text"].includes(a)||["md","html","txt","docx"].includes(from);
  const sc=t=>{let i=WANT.indexOf(t.to);i=i<0?60:i;if(docish&&DOCS.includes(t.to))return DOCS.indexOf(t.to)-60+(t.to===from?200:0);return i+(fam(t.to)===a?-30:0)+(t.steps.length-1)*14+(t.steps.length>1&&fam(t.to)!==a?45:0)+(t.to===from?200:0)};
  return[...targetsFor(from)].sort((x,y)=>sc(x)-sc(y))}

/* convert every open file to one format, with a status for each */
const bt={to:null,ctl:null,out:null,rows:new Map};
const wi=t=>{const i=WANT.indexOf(t);return i<0?60:i};
const LAB={wait:"aguardando",run:"convertendo…",done:"pronto",fail:"falhou",idle:"não convertido"};
const stat=f=>{const r=bt.rows.get(f);return r?" · "+(r.state==="skip"?r.note:LAB[r.state]):""};
const bSel=h("select",{id:"all-to","aria-label":"Formato para todos os arquivos"}),bGo=h("button",{type:"button",class:"btn"}),bAgain=h("button",{type:"button",class:"btn",text:"Converter de novo"}),
  bLead=h("span"),bBar=h("div",{class:"run"},h("i")),bSay=h("div",{class:"stat","aria-live":"polite"});
const openFiles=()=>files.filter(f=>src(f)&&src(f)!=="file");
function paintBatch(){const r=[...bt.rows.values()],n=k=>r.filter(x=>x.state===k).length,fin=n("done")+n("fail")+n("skip");
  bBar.hidden=!bt.ctl;bBar.style.setProperty("--p",Math.max(.04,(fin+r.filter(x=>x.state==="run").reduce((s,x)=>s+(x.p||0),0))/(r.length||1)));
  bSay.textContent=!r.length?"":bt.ctl?`${fin} de ${r.length} concluídos`:[n("done")&&`${n("done")} convertidos`,n("fail")&&`${n("fail")} com falha`,n("skip")&&`${n("skip")} ignorados`,n("idle")&&`${n("idle")} parados`].filter(Boolean).join(", ")}
function drawBatch(){const b=$("#batch"),many=openFiles();b.hidden=many.length<2;if(b.hidden)return;
  const cnt=new Map;for(const f of many)for(const t of new Set(targetsFor(f.format).map(x=>x.to)))if(t!==f.format)cnt.set(t,(cnt.get(t)||0)+1);
  const opts=[...cnt].sort((x,y)=>y[1]-x[1]||wi(x[0])-wi(y[0]));if(!opts.length){b.hidden=true;return}
  const sig=opts.map(o=>o.join(":")).join()+"/"+many.length;
  if(bSel.dataset.sig!==sig){bSel.dataset.sig=sig;const keep=bt.to;bSel.replaceChildren(...opts.map(([t,k])=>h("option",{value:t,text:k<many.length?`${ext(t)} (${k} de ${many.length} arquivos)`:ext(t)})));bSel.value=opts.some(o=>o[0]===keep)?keep:opts[0][0];bt.to=bSel.value}
  const busy=!!bt.ctl;bSel.disabled=busy;bLead.textContent=`Converter os ${many.length} arquivos para`;
  bGo.textContent=busy?"Parar":bt.out?"Salvar tudo":"Converter";bAgain.hidden=busy||!bt.out;
  if(b.firstChild!==bLead)b.replaceChildren(bLead,bSel,bGo,bAgain,bBar,bSay);paintBatch()}
const sync=()=>{drawSide();paintBatch()};
async function runBatch(){const many=openFiles(),to=bSel.value,ctl=new AbortController,all=[];
  bt.ctl=ctl;bt.to=to;bt.out=null;bt.rows=new Map(many.map(f=>[f,{state:"wait"}]));sync();
  for(const f of many){const r=bt.rows.get(f);if(ctl.signal.aborted)break;
    if(!files.includes(f)){bt.rows.delete(f);continue}
    const path=targetsFor(f.format).find(t=>t.to===to);
    if(!path||f.format===to){r.state="skip";r.note=path?`já é ${ext(to)}`:`não vira ${ext(to)}`;sync();continue}
    r.state="run";sync();
    try{const res=await solo({name:f.name,bytes:f.bytes,format:f.format},path,{},{progress:p=>{if(p!=null){r.p=p;paintBatch()}}},ctl.signal,f.siblings);if(files.includes(f))all.push(...res.files);r.state="done"}
    catch(e){if(ctl.signal.aborted)break;r.state="fail";r.note=erroPT(e)}
    sync()}
  for(const r of bt.rows.values())if(r.state==="wait"||r.state==="run")r.state="idle";
  bt.ctl=null;bt.out=all.length?merge(all):null;sync();
  const bad=[...bt.rows.values()].filter(r=>r.state==="fail").length;if(bad)toast(`${plural(bad,"arquivo")} ${bad===1?"não foi convertido":"não foram convertidos"}.`)}
bGo.onclick=()=>{if(bt.ctl)bt.ctl.abort();else if(bt.out)save(bt.out,"arquivos-convertidos",bGo);else runBatch()};
bAgain.onclick=()=>runBatch();
bSel.onchange=()=>{bt.to=bSel.value;bt.out=null;bt.rows=new Map;sync()};

const queue=[];let busy=0;
function pump(){while(busy<1&&queue.length){const j=queue.shift();if(j.state!=="wait")continue;busy++;j.run().finally(()=>{busy--;pump()})}}
const HEAVY=new Set(["ffmpeg","magick"]);
function job(f,path){const from=src(f),name=F[path.to].name;
  const j={f,path,state:"idle",opts:{},urls:[],ctl:null,res:null};
  const paper=h("div",{class:"paper"}),zoom=h("button",{type:"button",class:"zoom",hidden:true,"aria-label":`Ver de perto a versão em ${ext(path.to)}`,onclick:()=>closer(j)}),poster=h("div",{class:"poster"},word(path.to),paper,zoom),meta=h("small"),btn=h("button",{type:"button",class:"btn"});
  j.el=h("article",{class:"card",style:tone(path.to),"aria-label":name},poster,h("div",{class:"cap"},h("div",{},h("b",{text:WHY[path.to]||name}),meta),btn));
  const say=(a,b,p)=>{zoom.hidden=true;paper.className="paper";paper.replaceChildren(h("div",{class:"say"},h("b",{text:a}),b||"",p?h("div",{class:"run"},h("i")):null))};
  const paint=()=>{btn.disabled=false;if(j.state==="idle"){say("Ainda não convertido","Aperte Converter para ver.");meta.textContent=ext(path.to).toUpperCase();btn.textContent="Converter"}
    if(j.state==="wait"){say("Convertendo","",true);meta.textContent="";btn.textContent="Parar"}
    if(j.state==="error")btn.textContent="Tentar de novo"};
  btn.onclick=()=>{if(j.state==="done")save(j.res.files,baseName(f.name,f.format)+"-"+extOf(path.to),btn);else if(j.state==="wait"||j.state==="run")j.stop();else {j.auto=false;j.start(true)}};
  j.start=first=>{j.state="wait";paint();first?queue.unshift(j):queue.push(j);pump()};
  j.stop=()=>{if(j.ctl)j.ctl.abort();j.urls.forEach(URL.revokeObjectURL);j.urls=[];if(j.state!=="done"){j.state="idle";paint()}};
  j.url=(b,t)=>{const u=URL.createObjectURL(new Blob([b],{type:t}));j.urls.push(u);return u};
  j.run=async()=>{const ctl=j.ctl=new AbortController;j.state="run";let line=paper.querySelector(".say");const note=t=>{if(line&&j.ctl===ctl&&line.childNodes[1])line.childNodes[1].textContent=t};
    try{const r=await solo({name:f.name,bytes:f.bytes,format:from},path,j.opts,{progress:p=>{if(p!=null)paper.style.setProperty("--p",p)},asset:(p,total)=>note(`Baixando o conversor, ${size(Math.round(p*total))} de ${size(total)}`)},ctl.signal,f.siblings);
      if(j.ctl!==ctl||ctl.signal.aborted)return;j.res=r;j.state="done";const total=r.files.reduce((n,x)=>n+x.bytes.length,0),plan=savePlan(r.files,"x");
      meta.textContent=(r.files.length>1?`${r.files.length} arquivos em um zip, `:plan.wrapped?"Em um zip, ":"")+size(total);btn.textContent="Salvar";btn.disabled=false;
      say("Pronto para salvar","");await show(j,paper,false);zoom.hidden=!!paper.querySelector("audio,video");drawTop()}
    catch(e){if(j.ctl!==ctl||ctl.signal.aborted)return;if(j.auto)return swap(j);j.state="error";say("Este não converteu",erroPT(e));meta.textContent="";paint()}};
  paint();return j}

/* a suggestion that can't work for this file gives its place to the next one */
function swap(j){const f=j.f;j.state="gone";const next=rank(src(f)).find(t=>!f.jobs.has(t.to)&&!f.skip.has(t.to)&&light(t));f.skip.add(j.path.to);f.jobs.delete(j.path.to);if(next&&!f.skip.has(next.to)){const n=job(f,next);f.jobs.set(next.to,n);n.auto=true;n.start()}if(f===cur)draw()}
const light=t=>!t.steps.some(s=>HEAVY.has(s.engine));
/* what the result looks like */
const frame=(html,el,full)=>{const i=h("iframe",{sandbox:"",title:"Prévia",tabindex:full?null:"-1",scrolling:full?null:"no",srcdoc:html});el.replaceChildren(i);if(!full){const s=()=>{i.style.transform=`scale(${el.clientWidth/560})`};s();new ResizeObserver(s).observe(el)}};
const dec=b=>new TextDecoder("utf-8",{fatal:false}).decode(b);
const b64=b=>{let s="";for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)};
function book(bytes){const z=unzipSync(bytes),opf=Object.keys(z).find(n=>/\.opf$/i.test(n)),dir=opf?opf.replace(/[^/]*$/,""):"",x=new DOMParser().parseFromString(dec(z[opf]),"application/xml"),items=new Map([...x.getElementsByTagNameNS("*","item")].map(i=>[i.getAttribute("id"),i.getAttribute("href")]));
  let body="";for(const r of x.getElementsByTagNameNS("*","itemref")){const p=dir+decodeURIComponent(items.get(r.getAttribute("idref"))||"");if(!z[p]||/nav|toc|cover/i.test(p))continue;const d=new DOMParser().parseFromString(dec(z[p]),"text/html");
    for(const im of d.querySelectorAll("img")){const q=new URL(im.getAttribute("src")||"","http://x/"+p).pathname.slice(1);if(z[q])im.src=`data:${IMG[q.split(".").pop().replace("jpeg","jpg")]||"image/png"};base64,`+b64(z[q])}
    body+=d.body.innerHTML;if(d.body.textContent.trim().length>400||body.length>6e4)break}
  return`<body style="font:25px/1.5 Helvetica,Arial,sans-serif;margin:36px;overflow-wrap:anywhere">${body}`}
async function show(j,el,full){const r=j.res.files[0],t=r.format;try{
  if(IMG[t]){el.classList.toggle("pic",!full);return el.replaceChildren(h("img",{src:j.url(r.bytes,IMG[t]),alt:""}))}
  if(AUD[t])return el.replaceChildren(h("audio",{controls:true,preload:"metadata",src:j.url(r.bytes,AUD[t])}));
  if(VID[t])el.classList.toggle("pic",!full);if(VID[t])return el.replaceChildren(h("video",{controls:true,preload:"metadata",src:j.url(r.bytes,VID[t])}));
  if(t==="html")return frame(dec(r.bytes.subarray(0,3e6)),el,full);
  if(t==="epub")return frame(book(r.bytes),el,full);
  if(t==="ttf"||t==="otf"||t==="woff2"||t==="woff"){const n="p"+Math.random().toString(36).slice(2),ff=await new FontFace(n,r.bytes.slice().buffer).load();document.fonts.add(ff);return el.replaceChildren(h("div",{class:"say",style:`font:${full?64:30}px/1.15 ${n};color:#15161a`,text:"Aa Bb Cc 123"}))}
  if(TEXT.has(t)||F[t]&&/^text\//.test(F[t].mime))return el.replaceChildren(h("pre",{text:dec(r.bytes.subarray(0,full?2e5:1800))}));
  if(r.bytes.length<4e7&&F[t]&&isReadable(t)){const all=targetsFor(t),to=all.find(x=>x.to==="png"&&x.steps.length===1)||all.find(x=>x.to==="html"&&x.steps.length===1)||all.find(x=>x.to==="png"&&!x.steps.some(s=>HEAVY.has(s.engine)));
    if(to){const o=(await solo({name:r.name,bytes:r.bytes,format:t},to,{maxSide:"1280",pages:"1",scale:1},{},j.ctl.signal)).files[0];if(to.to==="html")return frame(dec(o.bytes),el,full);return el.replaceChildren(h("img",{src:j.url(o.bytes,"image/png"),alt:""}))}}
  }catch{}
  el.replaceChildren(h("div",{class:"say"},h("b",{text:r.name}),size(r.bytes.length)))}
function closer(j){const d=h("dialog",{"aria-label":"Resultado"}),full=h("div",{class:"full"}),s=h("button",{type:"button",class:"btn",text:"Salvar"}),r=j.res;s.onclick=()=>save(r.files,baseName(j.f.name,j.f.format)+"-"+extOf(j.path.to),s);
  const body=h("div",{class:"db"},full),opts=optionsFor(r.via||j.path);
  if(opts.length){const v={...j.opts},box=h("div",{class:"opts"});opts.forEach((o,n)=>{const id="opt-"+n,now=v[o.id]!==undefined?v[o.id]:o.default;
    if(o.type==="select")box.append(h("label",{for:id},tr(o.label),h("select",{id,onchange:e=>v[o.id]=e.target.value},o.choices.map(([a,b])=>h("option",{value:a,text:tr(b),selected:String(a)===String(now)})))));
    else if(o.type==="toggle")box.append(h("label",{class:"tick",for:id},h("input",{id,type:"checkbox",checked:!!now,onchange:e=>v[o.id]=e.target.checked}),tr(o.label)));
    else if(o.type==="range"){const b=h("b",{text:String(now)});box.append(h("label",{for:id},h("span",{},tr(o.label)+" ",b),h("input",{id,type:"range",min:o.min,max:o.max,step:o.step||1,value:now,oninput:e=>{v[o.id]=+e.target.value;b.textContent=e.target.value}})))}
    else box.append(h("label",{for:id},tr(o.label),h("input",{id,type:o.type==="number"?"number":"text",value:now??"",placeholder:o.placeholder||"",oninput:e=>v[o.id]=o.type==="number"?(e.target.value===""?undefined:+e.target.value):e.target.value})))});
    box.append(h("button",{type:"button",class:"btn",text:"Converter de novo",onclick:()=>{j.opts=v;d.close();j.start(true)}}));body.append(box)}
  const notes=[...r.notes||[],...(r.files.length>1?r.files.slice(0,200).map(f=>`${f.name}, ${size(f.bytes.length)}`):[])];if(notes.length)body.append(h("ul",{class:"notes"},notes.map(n=>h("li",{text:n}))));
  d.append(h("div",{class:"dh"},h("h2",{text:r.files.length>1?`${r.files.length} arquivos`:r.files[0].name}),s,h("button",{type:"button",class:"x","aria-label":"Fechar",onclick:()=>d.close()},"×")),body);
  d.addEventListener("click",e=>{if(e.target===d)d.close()});d.addEventListener("close",()=>d.remove());document.body.append(d);d.showModal();show(j,full,true)}

/* the wall of posters */
function drawTop(){const b=$("#save-all");if(!b||!cur)return;const n=[...cur.jobs.values()].filter(j=>j.state==="done").length;b.hidden=n<2;b.textContent=`Salvar todos (${n})`}
function draw(){drawSide();const m=$("#main");
  if(!cur)return m.replaceChildren(h("div",{class:"top"},h("h2",{text:"Converter para"})),h("p",{class:"empty",text:"Escolha um arquivo ou um exemplo, e ele aparece aqui nos formatos em que pode virar."}));
  const f=cur,from=src(f),out=[];
  if(!from||from==="file"){const s=h("select",{id:"treat",onchange:e=>{if(e.target.value){f.format=e.target.value;for(const j of f.jobs.values())j.stop();f.jobs.clear();draw()}}},h("option",{value:"",text:"Escolha um formato"}),Object.values(F).filter(x=>isReadable(x.id)&&x.id!=="file").sort((a,b)=>a.id.localeCompare(b.id)).map(x=>h("option",{value:x.id,text:`${ext(x.id)}, ${x.name}`})));
    out.push(h("div",{class:"empty",style:"margin-bottom:28px"},h("p",{text:"O conversor não reconheceu este arquivo."}),h("label",{},"Se você sabe o que é, trate como ",s)));if(!from)return m.replaceChildren(...out)}
  const all=rank(from),byTo=new Map(all.map(t=>[t.to,t]));
  if(!f.jobs.size)for(const t of all.slice(0,8)){const j=job(f,t);f.jobs.set(t.to,j);if(f.bytes.length<25e6&&light(t)){j.auto=true;j.start()}}
  const cards=h("div",{class:"cards"},[...f.jobs.values()].map(j=>j.el));
  out.push(h("div",{class:"top"},h("h2",{text:"Converter para"}),h("button",{type:"button",class:"btn",id:"save-all",hidden:true,onclick:e=>save(merge([...f.jobs.values()].filter(j=>j.state==="done").flatMap(j=>j.res.files)),"arquivos-convertidos",e.currentTarget)})),cards);
  const rest=all.filter(t=>!f.jobs.has(t.to));
  if(rest.length){const list=h("div"),q=h("input",{type:"search",id:"find",placeholder:"Buscar um formato","aria-label":"Buscar um formato",autocomplete:"off"});
    const fill=()=>{const s=q.value.trim().toLowerCase().replace(/^\./,""),rows=[];for(const a of[...FAMILIES].sort((x,y)=>(y.id===fam(from))-(x.id===fam(from)))){const r=rest.filter(t=>fam(t.to)===a.id&&!f.jobs.has(t.to)&&(!s||t.to.includes(s)||F[t.to].name.toLowerCase().includes(s)||F[t.to].ext.some(x=>x.includes(s))));
        if(r.length)rows.push(h("div",{class:"fam"},h("h3",{text:a.name}),h("div",{class:"chips"},r.map(t=>h("button",{type:"button",class:"chip",style:tone(t.to),title:F[t.to].name,text:ext(t.to),onclick:()=>{const j=job(f,byTo.get(t.to));f.jobs=new Map([[t.to,j],...f.jobs]);j.start(true);draw();scrollTo({top:$("#main").offsetTop,behavior:"smooth"})}})))))}
      list.replaceChildren(...rows.length?rows:[h("p",{class:"empty",text:`Nenhum formato corresponde a "${s}".`})])};
    q.addEventListener("input",fill);fill();out.push(h("section",{class:"more"},h("div",{class:"top"},h("h2",{text:`${rest.length} ${rest.length===1?"outro formato":"outros formatos"}`}),rest.length>12?q:null),list))}
  m.replaceChildren(...out);drawTop();for(const e of m.querySelectorAll(".word"))e.refit()}

/* directory of file types */
let pick=null;function directory(){const s=$("#q").value.trim().toLowerCase().replace(/^\./,""),out=[];
  if(pick){const x=F[pick],to=isReadable(pick)?rank(pick).map(t=>t.to):[],by=Object.keys(F).filter(i=>i!==pick&&isReadable(i)&&targetsFor(i).some(t=>t.to===pick)).sort(),row=(t,l)=>l.length?h("div",{class:"fam"},h("h3",{text:t}),h("div",{class:"chips"},l.map(i=>h("span",{class:"chip",style:tone(i)+";display:grid;place-items:center",text:ext(i),title:F[i].name})))):null;
    out.push(h("p",{},h("button",{type:"button",class:"link",text:"Voltar para todos os tipos de arquivo",onclick:()=>{pick=null;directory()}})),h("p",{style:"margin-bottom:16px"},h("b",{text:x.name}),` ${x.ext.map(e=>"."+e).join(", ")}`),row("Converte para",to)||h("p",{text:"Este conversor salva esse formato, mas não consegue abri-lo."}),row("Vem de",by))}
  else{const t=stats();if(!s)out.push(h("p",{style:"margin-bottom:16px",text:`Abre ${t.readable} formatos e salva ${t.writable}. Escolha um para ver em que ele pode virar.`}));
    for(const a of FAMILIES){const l=Object.values(F).filter(x=>x.family===a.id&&x.id!=="file"&&(isReadable(x.id)||isWritable(x.id))&&(!s||x.id.includes(s)||x.name.toLowerCase().includes(s)||x.ext.some(e=>e.includes(s)))).sort((p,q)=>p.id.localeCompare(q.id));
      if(l.length)out.push(h("div",{class:"fam"},h("h3",{text:a.name}),h("div",{class:"chips"},l.map(x=>h("button",{type:"button",class:"chip",style:tone(x.id),title:x.name,text:x.ext[0],onclick:()=>{pick=x.id;directory();$("#f-list").scrollTop=0}})))))}
    if(!out.length)out.push(h("p",{text:`Nada corresponde a "${s}". O conversor ainda não abre esse formato.`}))}
  $("#f-list").replaceChildren(...out.filter(Boolean))}

/* wiring */
const take=l=>{if(l&&l.length){touched=true;add(l)}};
$("#choose").onclick=()=>$("#pick").click();$("#pick").onchange=e=>{take(e.target.files);e.target.value=""};
$("#show-formats").textContent=`Abre ${stats().readable} tipos de arquivo`;
const openFormats=()=>{pick=null;directory();$("#formats").showModal()};$("#show-formats").onclick=openFormats;$("#q").oninput=()=>{pick=null;directory()};
$("#show-about").onclick=()=>$("#about").showModal();
$("#credits").textContent=`Feito com software de código aberto: ${Object.values(engines).map(e=>e.name).join(", ")}. Os avisos completos estão em Licenças.`;
for(const d of document.querySelectorAll("dialog"))d.addEventListener("click",e=>{if(e.target===d||e.target.closest("[data-close]"))d.close()});
const grab=async n=>{const r=await fetch(new URL(n,document.baseURI));if(!r.ok)throw 0;return new Uint8Array(await r.arrayBuffer())};
let legal=null;$("#show-notices").onclick=async()=>{$("#notices").showModal();if(legal)return;$("#n-text").textContent="Carregando";try{legal=await grab("notices.txt");$("#n-text").textContent=dec(legal)}catch{$("#n-text").textContent="Não foi possível carregar os avisos. Recarregue a página e tente de novo."}};
$("#save-notices").onclick=e=>{if(legal)save([{name:"Conversor - avisos de terceiros.txt",bytes:legal,format:"txt"}],"notices",e.currentTarget)};
$("#save-scripts").onclick=async e=>{const b=e.currentTarget;try{save([{name:"Conversor - scripts de montagem.txt",bytes:await grab("build-scripts.txt"),format:"txt"}],"build-scripts",b)}catch{toast("Não foi possível carregar os scripts de build.")}};
let depth=0;const has=e=>e.dataTransfer&&[...e.dataTransfer.types||[]].includes("Files");
addEventListener("dragenter",e=>{if(has(e)){e.preventDefault();depth++;$("#over").hidden=false}});addEventListener("dragover",e=>{if(has(e))e.preventDefault()});
addEventListener("dragleave",e=>{if(has(e)&&!(depth=Math.max(0,depth-1)))$("#over").hidden=true});addEventListener("drop",e=>{if(has(e)){e.preventDefault();depth=0;$("#over").hidden=true;take(e.dataTransfer.files)}});
addEventListener("paste",e=>{const l=e.clipboardData&&e.clipboardData.files;if(l&&l.length){e.preventDefault();take(l)}});
draw();sample(SAMPLES[0],true);if(location.hash==="#formats")openFormats();
