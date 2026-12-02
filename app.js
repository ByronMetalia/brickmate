const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),r1=v=>Math.round(v*10)/10;
const hex2=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return /^[0-9a-f]{6}$/i.test(h)?[0,2,4].map(i=>parseInt(h.substr(i,2),16)):null};
const rgb2=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
const rgbaStr=(hex,a=1)=>{const c=hex2(hex)||[124,58,237];return`rgba(${c[0]},${c[1]},${c[2]},${clamp(a,0,1)})`};
const hslToHex=(h,s=100,l=50)=>{
  s/=100;l/=100;
  const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);
  const f=n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1))));
  return rgb2([f(0),f(8),f(4)]);
};
const hsvToHex=(h,s,v)=>{
  s/=100;v/=100;
  const c=v*s,x=c*(1-Math.abs(((h/60)%2)-1)),m=v-c;
  let r=0,g=0,b=0;
  if(h<60){r=c;g=x;b=0}
  else if(h<120){r=x;g=c;b=0}
  else if(h<180){r=0;g=c;b=x}
  else if(h<240){r=0;g=x;b=c}
  else if(h<300){r=x;g=0;b=c}
  else{r=c;g=0;b=x}
  return rgb2([Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]);
};
const hexToHsv=hex=>{
  const rgb=hex2(hex)||[124,58,237];
  const r=rgb[0]/255,g=rgb[1]/255,b=rgb[2]/255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  let h=0;
  if(d!==0){
    if(max===r)h=((g-b)/d)%6;
    else if(max===g)h=(b-r)/d+2;
    else h=(r-g)/d+4;
    h=Math.round(h*60);
    if(h<0)h+=360;
  }
  const s=max===0?0:Math.round((d/max)*100);
  const v=Math.round(max*100);
  return{h,s,v};
};
const fmtClock=s=>{const t=Math.max(0,Math.floor(s)),m=Math.floor(t/60),sec=t%60;return m+':'+String(sec).padStart(2,'0')};

function toast(msg){
  const el=$('amsg');el.textContent=msg;el.classList.add('on');
  clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.remove('on'),2200);
}

function proc(src,kCol,tolVal,softVal){
  const T=tolVal*4.4167,S=softVal*4.4167,d=src.data;
  const o=new ImageData(src.width,src.height),od=o.data,[kr,kg,kb]=kCol;
  for(let i=0;i<d.length;i+=4){
    const dr=d[i]-kr,dg=d[i+1]-kg,db=d[i+2]-kb,dist=Math.sqrt(dr*dr+dg*dg+db*db);
    let a=255;
    if(dist<=T)a=0;else if(S>0&&dist<T+S)a=(dist-T)/S*255;
    a=Math.min(d[i+3],a);
    od[i]=d[i];od[i+1]=d[i+1];od[i+2]=d[i+2];od[i+3]=a;
  }
  return o;
}

function encodeGIF(list,w,h){
  const step=Math.max(1,Math.floor(list.length*w*h/30000));let samp=[],n=0;
  list.forEach(f=>{const d=f.data.data;for(let i=0;i<d.length;i+=4)if(d[i+3]>=128&&n++%step===0)samp.push([d[i],d[i+1],d[i+2]])});
  let boxes=[samp.length?samp:[[0,0,0]]];
  while(boxes.length<255){
    let bi=-1,bl=1;boxes.forEach((b,i)=>{if(b.length>bl){bl=b.length;bi=i}});if(bi<0)break;
    const b=boxes[bi];let ch=0,best=-1;
    for(let c=0;c<3;c++){let mn=255,mx=0;for(const p of b){if(p[c]<mn)mn=p[c];if(p[c]>mx)mx=p[c]}if(mx-mn>best){best=mx-mn;ch=c}}
    b.sort((a,c)=>a[ch]-c[ch]);const m=b.length>>1;boxes.splice(bi,1,b.slice(0,m),b.slice(m));
  }
  const pal=[[0,0,0]];
  boxes.forEach(b=>{const s=[0,0,0];b.forEach(p=>{s[0]+=p[0];s[1]+=p[1];s[2]+=p[2]});pal.push(s.map(v=>Math.round(v/b.length)))});
  while(pal.length<256)pal.push([0,0,0]);
  const cache=new Int16Array(32768).fill(-1);
  const near=(r,g,b)=>{
    const k=(r>>3)<<10|(g>>3)<<5|(b>>3);if(cache[k]>=0)return cache[k];
    let bi=1,bd=1e9;for(let i=1;i<=boxes.length;i++){const p=pal[i],d=(p[0]-r)**2+(p[1]-g)**2+(p[2]-b)**2;if(d<bd){bd=d;bi=i}}
    return cache[k]=bi;
  };
  const o=[],w16=v=>o.push(v&255,v>>8&255);
  o.push(...'GIF89a'.split('').map(c=>c.charCodeAt(0)));w16(w);w16(h);o.push(0xF7,0,0);
  pal.forEach(p=>o.push(...p));
  o.push(0x21,0xFF,0x0B,...'NETSCAPE2.0'.split('').map(c=>c.charCodeAt(0)),3,1,0,0,0);
  list.forEach(f=>{
    const d=f.data.data,idx=new Uint8Array(w*h);
    for(let i=0,j=0;i<d.length;i+=4,j++)idx[j]=d[i+3]<128?0:near(d[i],d[i+1],d[i+2]);
    o.push(0x21,0xF9,4,0x09);w16(Math.round(f.delay/10));o.push(0,0);
    o.push(0x2C);w16(0);w16(0);w16(w);w16(h);o.push(0,8);
    const data=lzw(idx);for(let i=0;i<data.length;i+=255){const c=data.slice(i,i+255);o.push(c.length,...c)}
    o.push(0);
  });
  o.push(0x3B);return new Uint8Array(o);
}
function lzw(idx){
  const out=[];let cur=0,bits=0,size=9,next=258,dict=new Map();
  const put=c=>{cur|=c<<bits;bits+=size;while(bits>=8){out.push(cur&255);cur>>=8;bits-=8}if(next>(1<<size)-1&&size<12)size++};
  put(256);let p=idx[0];
  for(let i=1;i<idx.length;i++){
    const c=idx[i],k=p*256+c,v=dict.get(k);
    if(v!==undefined)p=v;
    else{
      put(p);
      if(next<4096)dict.set(k,next++);
      else{put(256);size=9;next=258;dict.clear()}
      p=c;
    }
  }
  put(p);put(257);if(bits>0)out.push(cur&255);
  return out;
}
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()}
const exportBaseName=()=>((proj&&proj.name)?proj.name:'ladrimate').replace(/[\\/:*?"<>|]+/g,'').trim()||'ladrimate';

let W=1080,H=1080,T=5,FPS=15,tm=0,playing=false,t0=0;
let layers=[],sel=null,selSet=[],multiMode=false,aBg=false,aBgRGB=[255,255,255];
let drag=null,cdrag=null,repTarget=null,menuOpen=false,clip=[],pastePop=null,lpTimer=null,lpStart=null,panel=null,posMode='sc';
let animTab='in',animEdit=false,animEditSub='dur',tlOpen=false,sideOpen=false,tefxActive='shadow';
let snapGuides={x:[],y:[],gaps:[]},lastTap=0;
let hist=[],redoStack=[];
let activeGroup=null;
let activeGradStopIdx=0;
let scSel=false; /* escena seleccionada desde el panel de escenas (footer contextual de escena) */
let tlSel=null; /* clip seleccionado desde la línea de tiempo (no selecciona el objeto en el lienzo) */
let ucpKeepStop=false; /* conserva Color 1/Color 2 activo al entrar/salir del cuentagotas */

/* AJUSTE 6: vista previa de animación en línea de tiempo */
let animPreview=null;

/* Estado de Efectos para Formas, Imágenes y GIF (Cambios 1 y 2) */
let efxCat=null; // null | 'shadow' | 'blend' | 'tone'
let efxCustomSub='blur'; // 'blur' | 'color' | 'angle' | 'dist'
let efxToneTarget='shadow'; // 'shadow' | 'highlight'

/* Estado del Selector Unificado de Colores */
let ucpTab='muestras';
let ucpEyeMode=false;
let ucpEyeColor='#7c3aed';
let ucpEyeDrag=false;
let ucpReturnPanel=null;
let ucpHsv={h:260,s:75,v:93};
let ucpLastHex='';

const COLOR_PANELS=['shcolor','shbcol','tcolor','tefxcolor','shfxcolor','imgfxcolor'];

const ac=$('ac'),sx=ac.getContext('2d',{willReadFrequently:true});ac.width=W;ac.height=H;
const ov=$('seloverlay'),ox=ov.getContext('2d');


/* =========================================================================
   ESCENAS: cada escena es un lienzo independiente. Las variables globales
   (layers, T, aBg, aBgRGB) siempre representan la escena ACTIVA; las demás
   escenas se guardan en `scenes`. El tiempo `tm` es local a la escena activa.
   ========================================================================= */
let scenes=[{id:'s0',T:5,aBg:false,aBgRGB:[255,255,255],layers:[],tr:null}],curScene=0,_sidN=0;
let scrubbing=false,transGap=-1;
const newSceneId=()=>'s'+Date.now().toString(36)+(++_sidN);
const TR_LIST=[['none','Ninguna'],['fade','Fundido'],['left','Desde la izquierda'],['right','Desde la derecha'],['up','Desde abajo'],['down','Desde arriba'],['zoom','Aumento'],['circle','Giro'],['pop','Emergente']];
function stashScene(){const sc=scenes[curScene];if(!sc)return;sc.T=T;sc.aBg=aBg;sc.aBgRGB=[...aBgRGB];sc.layers=layers}
function projT(){stashScene();let a=0;for(const sc of scenes)a+=sc.T;return a}
function sceneStart(i){stashScene();let a=0;for(let k=0;k<i&&k<scenes.length;k++)a+=scenes[k].T;return a}
function sceneIdxAt(g){stashScene();let a=0;for(let k=0;k<scenes.length;k++){if(g<a+scenes[k].T-1e-6)return k;a+=scenes[k].T}return scenes.length-1}
const gTime=()=>sceneStart(curScene)+tm;
function syncSceneUI(){
  $('adur').value=T;$('adurv').textContent=T.toFixed(1)+'s';
  setABg(aBg);$('abcol').value=rgb2(aBgRGB);$('abhex').value=rgb2(aBgRGB).toUpperCase();
}
/* carga la escena i como activa (NO guarda la anterior: quien llama decide) */
function enterScene(i){
  drag=null;cdrag=null;sideDrag=null;repTarget=null;animPreview=null;
  sel=null;selSet=[];multiMode=false;activeGroup=null;tlSel=null;scSel=false;menuOpen=false;
  $('ctxmenu').classList.remove('on');
  if(panel&&!['trans','export','files','size','canvasbg'].includes(panel))openPanel(null);
  curScene=i;const sc=scenes[i];
  delete sc._th;
  T=sc.T;aBg=sc.aBg;aBgRGB=[...sc.aBgRGB];layers=sc.layers;
  syncSceneUI();
  tm=0;
  renderAll();
}
function switchScene(i,keepTm){
  stashScene();
  if(i<0||i>=scenes.length||i===curScene)return;
  delete scenes[curScene]._th;
  enterScene(i);
  if(keepTm!==undefined)tm=keepTm;
}
function addScene(){
  stashScene();snap();
  const sc={id:newSceneId(),T:5,aBg:false,aBgRGB:[255,255,255],layers:[],tr:null};
  scenes.splice(curScene+1,0,sc);
  delete scenes[curScene]._th;
  if(playing)setPlaying(false);
  enterScene(curScene+1);
  if(!tlOpen)$('tltoggle').click();
  tlReveal();
  toast('Escena nueva (lienzo vacío)');
}
function duplicateScene(){
  stashScene();snap();
  const src=scenes[curScene];
  const sc={id:newSceneId(),T:src.T,aBg:src.aBg,aBgRGB:[...src.aBgRGB],tr:src.tr?Object.assign({},src.tr):null,layers:src.layers.map(cloneLayer)};
  src.tr=null; /* la transición hacia la escena siguiente pasa a la copia, que queda justo después */
  delete src._th;
  scenes.splice(curScene+1,0,sc);
  if(playing)setPlaying(false);
  enterScene(curScene+1);
  scSel=true;renderFooter();
  if(!tlOpen)$('tltoggle').click();
  tlReveal();
  toast('Escena duplicada');
}
function splitSceneInfo(){
  const sc=scenes[curScene];
  if(!sc)return{can:false,t:0};
  const t=r1(tm);
  return{can:t>=TL_MIN-TL_EPS&&(sc.T-t)>=TL_MIN-TL_EPS,t};
}
function splitLayerAtTime(L,t,durB){
  const a=L.st<t-TL_EPS?cloneLayer(L):null;
  const b=L.en>t+TL_EPS?cloneLayer(L):null;
  if(a){
    a.en=r1(Math.min(a.en,t));
    if(L.en>t+TL_EPS)a.outT='none';
    if(a.inT&&a.inT!=='none'&&a.inD>0)a.inD=r1(Math.max(.1,Math.min(a.inD,a.en-a.st)));
    if(a.outT&&a.outT!=='none'&&a.outD>0)a.outD=r1(Math.max(.1,Math.min(a.outD,a.en-a.st)));
    if(a.kind==='group'&&Array.isArray(a.children)){
      a.children=a.children.map(ch=>splitLayerAtTime(ch,t,durB).a).filter(Boolean);
    }
  }
  if(b){
    const origSt=L.st;
    const elapsedInLayer=Math.max(0,t-origSt);
    b.toff=(L.toff||0)+elapsedInLayer;
    b.st=r1(Math.max(0,origSt-t));
    b.en=r1(clamp(L.en-t,TL_MIN,durB));
    if(origSt<t-TL_EPS)b.inT='none';
    if(b.inT&&b.inT!=='none'&&b.inD>0)b.inD=r1(Math.max(.1,Math.min(b.inD,b.en-b.st)));
    if(b.outT&&b.outT!=='none'&&b.outD>0)b.outD=r1(Math.max(.1,Math.min(b.outD,b.en-b.st)));
    if(b.kind==='group'&&Array.isArray(b.children)){
      b.children=b.children.map(ch=>splitLayerAtTime(ch,t,durB).b).filter(Boolean);
    }
  }
  return{a,b};
}
function splitScene(){
  stashScene();
  const info=splitSceneInfo();
  if(!info.can){
    toast('Coloca el indicador dentro de la escena (mín. 0.2 s por lado)');
    return;
  }
  snap();
  if(playing)setPlaying(false);
  const src=scenes[curScene];
  const t=info.t;
  const durA=r1(t);
  const durB=r1(src.T-t);
  const layersA=[],layersB=[];
  src.layers.forEach(L=>{
    const{a,b}=splitLayerAtTime(L,t,durB);
    if(a&&(a.en-a.st)>=TL_MIN-TL_EPS)layersA.push(a);
    if(b&&(b.en-b.st)>=TL_MIN-TL_EPS)layersB.push(b);
  });
  const trNext=src.tr?Object.assign({},src.tr):null;
  if(trNext&&trNext.d>durB)trNext.d=Math.max(.2,Math.floor(durB*10)/10);
  src.T=durA;
  src.layers=layersA;
  src.tr=null;
  delete src._th;
  const scB={
    id:newSceneId(),
    T:durB,
    aBg:src.aBg,
    aBgRGB:[...src.aBgRGB],
    tr:trNext,
    layers:layersB
  };
  scenes.splice(curScene+1,0,scB);
  enterScene(curScene+1);
  scSel=true;
  renderAll();
  if(!tlOpen)$('tltoggle').click();
  tlReveal();
  toast('Escena dividida');
}
async function delScene(){
  stashScene();
  if(scenes.length<2){toast('El proyecto necesita al menos una escena');return}
  const r=await ask({title:'Eliminar escena',msg:'Se eliminará la escena '+(curScene+1)+' con todos sus elementos. Puedes deshacerlo.',buttons:[['cancel','Cancelar','sec'],['ok','Eliminar','pri']]});
  if(r!=='ok')return;
  stashScene();snap();
  if(playing)setPlaying(false);
  const idx=curScene;
  scenes.splice(idx,1);
  curScene=Math.min(idx,scenes.length-1);
  enterScene(curScene);
  toast('Escena eliminada');
}
function reorderScene(from,to){
  stashScene();
  if(from===to||from<0||to<0||from>=scenes.length||to>=scenes.length)return;
  snap();
  const act=scenes[curScene];
  const[m]=scenes.splice(from,1);scenes.splice(to,0,m);
  curScene=scenes.indexOf(act);
  renderAll();tlReveal();
  toast('Escena movida');
}
/* miniatura (cache para escenas inactivas; la activa se redibuja siempre) */
function sceneThumb(i){
  const sc=scenes[i];
  if(i!==curScene&&sc._th)return sc._th;
  const k=88/Math.max(W,H),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));
  const x=c.getContext('2d');x.scale(c.width/W,c.height/H);
  renderSceneTo(x,Math.max(0,Math.min(sc.T/2,sc.T-.01)),false,sc);
  const u=c.toDataURL('image/png');
  if(i!==curScene)sc._th=u;
  return u;
}
/* ---- render de una escena (cualquiera) y de la línea de tiempo global ---- */
function renderSceneTo(ctx,t,forceOpaqueBg,sc){
  ctx.clearRect(0,0,W,H);
  if(sc.aBg){ctx.fillStyle=rgb2(sc.aBgRGB);ctx.fillRect(0,0,W,H)}
  else if(forceOpaqueBg){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H)}
  for(const L of sc.layers)renderSingleLayer(L,ctx,t);
}
const _tcv=[null,null];
function tmpCv(n,w,h){let c=_tcv[n];if(!c)c=_tcv[n]=document.createElement('canvas');if(c.width!==w||c.height!==h){c.width=w;c.height=h}return c}
/* g = tiempo global. La transición ocupa los últimos `d` segundos de la escena saliente
   (así la duración total sigue siendo la suma de las escenas). Reutiliza fx() de las animaciones. */
function renderGlobalTo(ctx,g,opaque){
  stashScene();
  const i=sceneIdxAt(g),sc=scenes[i],t=Math.max(0,g-sceneStart(i)),nx=scenes[i+1],tr=sc.tr;
  const d=(nx&&tr&&tr.type&&tr.type!=='none')?Math.min(tr.d||1,sc.T):0;
  if(!d||t<sc.T-d){renderSceneTo(ctx,t,opaque,sc);return}
  const p=clamp((t-(sc.T-d))/d,0,1);
  const cw=ctx.canvas.width,ch=ctx.canvas.height,k=cw/W,m=ctx.getTransform();
  const a=tmpCv(0,cw,ch),b=tmpCv(1,cw,ch),ca=a.getContext('2d'),cb=b.getContext('2d');
  ca.setTransform(m);renderSceneTo(ca,t,opaque,sc);
  cb.setTransform(m);renderSceneTo(cb,0,opaque,nx);
  const slide=(tr.type==='left'||tr.type==='right'||tr.type==='up'||tr.type==='down')?1/.65:1;
  const v=fx(tr.type,(EASE[tr.e]||EASE.out)(p));
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,cw,ch);
  ctx.drawImage(a,0,0);
  ctx.translate(cw/2+v[0]*k*slide,ch/2+v[1]*k*slide);
  ctx.rotate(v[3]*Math.PI/180);ctx.scale(v[2],v[2]);
  ctx.globalAlpha=clamp(v[4],0,1);
  ctx.drawImage(b,-cw/2,-ch/2);
  ctx.restore();
}
function renderView(){
  if(scenes.length>1&&(playing||phDrag||scrubbing)&&!animPreview)renderGlobalTo(sx,sceneStart(curScene)+tm,false);
  else render(tm);
}

function setPlaying(v){
  playing=v;
  if(v)animPreview=null;
  $('playico').innerHTML=v?'<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>':'<polygon points="6 4 20 12 6 20 6 4"/>';
  if(v)t0=performance.now()-(sceneStart(curScene)+tm)*1000;
}
$('aplay').onclick=()=>setPlaying(!playing);
$('ascrub').oninput=e=>{animPreview=null;scrubbing=true;tlSeekTo(e.target.value/1000*projT(),true);setPlaying(false)};
['change','pointerup','pointercancel','touchend'].forEach(ev=>$('ascrub').addEventListener(ev,()=>{scrubbing=false}));

$('tltoggle').onclick=()=>{
  tlOpen=!tlOpen;
  $('tltoggle').classList.toggle('on',tlOpen);
  $('tldrawer').classList.toggle('on',tlOpen);
  $('miniscrub').style.display=tlOpen?'none':'flex';
  if(tlOpen)renderTL();
  else{
    if(scSel){scSel=false;if(panel==='scdur')openPanel(null);renderFooter()}
    if(tlSel){tlSel=null;if(panel==='tldur'||panel==='anim')openPanel(null);renderFooter()}
  }
};
$('tladd').onclick=()=>{repTarget=null;$('afile').click()};

function cloneLayer(L){
  return Object.assign({},L,{
    fr:L.fr?[...L.fr]:undefined,
    origFr:L.origFr?[...L.origFr]:undefined,
    tefxList:L.tefxList?[...L.tefxList]:undefined,
    tefxCfg:L.tefxCfg?JSON.parse(JSON.stringify(L.tefxCfg)):undefined,
    children:L.children?L.children.map(cloneLayer):undefined,
    gradCfg:L.gradCfg?JSON.parse(JSON.stringify(L.gradCfg)):undefined,
    efx:L.efx?JSON.parse(JSON.stringify(L.efx)):undefined
  });
}
function packState(){
  stashScene();
  return{
    W,H,T,aBg,aBgRGB:[...aBgRGB],
    sel:layers.indexOf(sel),
    selSet:selSet.map(x=>layers.indexOf(x)),
    layers:layers.map(cloneLayer),
    activeGroupIdx:activeGroup?layers.indexOf(activeGroup):-1,
    cur:curScene,
    scenes:scenes.map((sc,i)=>({id:sc.id,T:sc.T,aBg:sc.aBg,aBgRGB:[...sc.aBgRGB],tr:sc.tr?Object.assign({},sc.tr):null,layers:i===curScene?null:sc.layers.map(cloneLayer)}))
  };
}
function applyState(s){
  W=s.W;H=s.H;T=s.T;aBg=s.aBg;aBgRGB=[...s.aBgRGB];
  layers=s.layers.map(cloneLayer);
  if(Array.isArray(s.scenes)&&s.scenes.length){
    const cur=clamp(s.cur|0,0,s.scenes.length-1);
    scenes=s.scenes.map((x,i)=>i===cur
      ?{id:x.id||newSceneId(),T:s.T,aBg:s.aBg,aBgRGB:[...s.aBgRGB],tr:x.tr?Object.assign({},x.tr):null,layers:layers}
      :{id:x.id||newSceneId(),T:x.T,aBg:!!x.aBg,aBgRGB:[...(x.aBgRGB||[255,255,255])],tr:x.tr?Object.assign({},x.tr):null,layers:(x.layers||[]).map(cloneLayer)});
    curScene=cur;
  }else{
    scenes=[{id:newSceneId(),T:s.T,aBg:s.aBg,aBgRGB:[...s.aBgRGB],tr:null,layers:layers}];curScene=0;
  }
  if(tm>=T)tm=Math.max(0,T-.01);
  ac.width=W;ac.height=H;
  syncSizeInputs();
  document.querySelectorAll('[data-sz]').forEach(b=>b.classList.toggle('on',b.dataset.sz===W+'x'+H));
  $('adur').value=T;$('adurv').textContent=T.toFixed(1)+'s';$('atot').textContent=fmtClock(projT());
  setABg(aBg);$('abcol').value=rgb2(aBgRGB);$('abhex').value=rgb2(aBgRGB).toUpperCase();
  activeGroup=s.activeGroupIdx>=0?layers[s.activeGroupIdx]||null:null;
  const pool=activeGroup?(activeGroup.children||[]):layers;
  sel=s.sel>=0?layers[s.sel]||null:(pool.includes(sel)?sel:null);
  selSet=(s.selSet||[]).map(i=>layers[i]).filter(Boolean);
  if(sel&&!selSet.includes(sel))selSet=[sel];
  if(selSet.length<2)multiMode=false;
  menuOpen=false;$('ctxmenu').classList.remove('on');
  updHistBtns();renderAll();
}
function updHistBtns(){$('aundo').disabled=!hist.length;$('aredo').disabled=!redoStack.length}
function snap(){
  hist.push(packState());
  if(hist.length>35)hist.shift();
  redoStack=[];updHistBtns();
  scheduleAutoCopy(700);
}
function undo(){const s=hist.pop();if(!s)return;redoStack.push(packState());applyState(s);scheduleAutoCopy(500)}
function redo(){const s=redoStack.pop();if(!s)return;hist.push(packState());applyState(s);scheduleAutoCopy(500)}
$('aundo').onclick=undo;$('aredo').onclick=redo;
window.addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}
});

const EASE={
  out:p=>1-(1-p)**3,
  linear:p=>p,
  back:p=>1+2.70158*(p-1)**3+1.70158*(p-1)**2,
  energetic:p=>1-Math.cos(p*Math.PI/2)**3,
  elastic:p=>p<=0?0:p>=1?1:2**(-10*p)*Math.sin((p*10-.75)*2*Math.PI/3)+1
};
function bounceOut(x){const n=7.5625,d=2.75;if(x<1/d)return n*x*x;if(x<2/d){x-=1.5/d;return n*x*x+.75}if(x<2.5/d){x-=2.25/d;return n*x*x+.9375}x-=2.625/d;return n*x*x+.984375}
function fx(t,p){const q=1-p;switch(t){
  case'bounce':{const b=bounceOut(clamp(p,0,1));return[0,-(1-b)*H*.45,1,0,clamp(p*5,0,1)]}
  case'zoom':return[0,0,p,0,1];
  case'down':return[0,-q*H*.65,1,0,1];
  case'circle':return[0,0,.3+.7*p,q*360,p];
  case'fade':return[0,0,1,0,p];
  case'left':return[-q*W*.65,0,1,0,1];
  case'right':return[q*W*.65,0,1,0,1];
  case'up':return[0,q*H*.65,1,0,1];
  case'pop':return[0,0,p<.7?p/.7*1.12:1.12-(p-.7)/.3*.12,0,p];
  case'sway':{
    const d=Math.sin(p*Math.PI*3)*q;
    return[d*W*.09,Math.abs(d)*H*.02,1,d*18,Math.min(1,p*3)];
  }
  case'shake':{
    const d=Math.sin(p*Math.PI*9)*q;
    return[d*W*.06,Math.cos(p*Math.PI*7)*q*H*.015,1,d*4,Math.min(1,p*4)];
  }
}return[0,0,1,0,1]}

function lp(t,x,sp,I){const ph=x*sp*2*Math.PI;switch(t){
  case'pulse':return[0,0,1+Math.sin(ph)*.28*I,0,1];
  case'wobble':return[0,0,1,Math.sin(ph)*26*I,1];
  case'breeze':return[Math.sin(ph)*W*.06*I,-Math.cos(ph)*H*.04*I,1,Math.sin(ph)*8*I,1];
  case'float':return[0,-Math.sin(ph)*H*.12*I,1,0,1];
  case'spin':return[0,0,1,x*sp*360,1];
  case'shake':{
    const f1=Math.sin(ph*6),f2=Math.cos(ph*9.5);
    return[(f1*.75+f2*.25)*W*.026*I,Math.sin(ph*8)*H*.014*I,1,f1*2.4*I,1];
  }
  case'bounce':return[0,-Math.abs(Math.sin(ph/2))*H*.25*I,1,0,1];
  case'wave':return[Math.sin(ph)*W*.05*I,Math.sin(ph*2)*H*.05*I,1,Math.cos(ph)*12*I,1];
  case'blink':{const v=clamp(.5+1.5*Math.cos(ph*2),0,1);return[0,0,1,0,1-.85*I*(1-v)]}
  case'sway':{
    const sw=Math.sin(ph);
    return[sw*W*.055*I,(1-Math.cos(ph))*H*.018*I,1,sw*14*I,1];
  }
  case'yoyo':return[0,Math.sin(ph)*H*.16*I,1,0,1];
}return[0,0,1,0,1]}
function frameAt(L,x){const f=L.fr;if(f.length<2)return f[0].c;let m=(x*1000)%L.tot;for(const k of f){if(m<k.d)return k.c;m-=k.d}return f[f.length-1].c}

/* =========================================================================
   EFECTOS PARA FORMAS, IMÁGENES Y GIF (CAMBIOS 1 Y 2)
   ========================================================================= */
const SHADOW_TYPES=[
  ['none','Ninguna',{blur:0,dist:0,angle:45,alpha:0,col:'#000000'}],
  ['classic','Sombra clásica',{blur:10,dist:8,angle:45,alpha:0.42,col:'#000000'}],
  ['soft','Sombra suave',{blur:24,dist:6,angle:90,alpha:0.28,col:'#000000'}],
  ['lifted','Sombra alzada',{blur:20,dist:16,angle:90,alpha:0.45,col:'#0f172a'}],
  ['glow','Resplandor',{blur:22,dist:0,angle:0,alpha:0.75,col:'#fde047'}],
  ['halo','Aureola fuerte',{blur:12,dist:0,angle:0,alpha:0.9,col:'#ffffff'}],
  ['blurry','Sombra borrosa',{blur:38,dist:10,angle:45,alpha:0.55,col:'#1e1b4b'}],
  ['custom','Sombra personalizada',{blur:18,dist:10,angle:45,alpha:0.55,col:'#000000'}]
];

const BLEND_MODES=[
  ['normal','Normal','source-over'],
  ['multiply','Multiplicar','multiply'],
  ['screen','Pantalla','screen']
];

const TONE_PRESETS=[
  ['none','Ninguno',null],
  ['tint','Tinte',{sh:'#1e3a8a',hi:'#93c5fd',mix:0.45}],
  ['grayscale','Escala de grises',{sh:'#000000',hi:'#ffffff',mix:1}],
  ['darken','Oscurecer',{sh:'#090d16',hi:'#64748b',mix:0.72}],
  ['colorize','Colorear',{sh:'#312e81',hi:'#38bdf8',mix:0.85}],
  ['custom','Personalizar',{sh:'#1e3a8a',hi:'#34d399',mix:1}],
  ['cobalt','Cobalto',{sh:'#0f172a',hi:'#2563eb',mix:1}],
  ['magenta','Magenta',{sh:'#500724',hi:'#f472b6',mix:1}],
  ['tangerine','Mandarina',{sh:'#431407',hi:'#fb923c',mix:1}],
  ['violet','Violeta',{sh:'#2e1065',hi:'#a78bfa',mix:1}],
  ['emerald','Esmeralda',{sh:'#022c22',hi:'#34d399',mix:1}],
  ['scarlet','Escarlata',{sh:'#450a0a',hi:'#ef4444',mix:1}],
  ['twilight','Crepúsculo',{sh:'#1e1b4b',hi:'#c084fc',mix:1}],
  ['sorbet','Sorbete',{sh:'#831843',hi:'#fbcfe8',mix:1}],
  ['slate','Pizarra',{sh:'#1e293b',hi:'#cbd5e1',mix:1}],
  ['mahogany','Caoba',{sh:'#3b140c',hi:'#d97706',mix:1}]
];

function ensureLayerEffects(L){
  if(!L.efx){
    L.efx={
      shadowType:'none',
      shadowBlur:16,
      shadowCol:'#000000',
      shadowAlpha:0.45,
      shadowAngle:45,
      shadowDist:8,
      blend:'normal',
      tone:'none',
      toneSh:'#1e3a8a',
      toneHi:'#34d399',
      toneMix:1
    };
    if(L.kind==='shape'&&(L.shShadow||0)>0){
      const amt=L.shShadow/100;
      L.efx.shadowType='classic';
      L.efx.shadowBlur=Math.round(24*amt);
      L.efx.shadowCol=L.shShadowCol||'#1e1b4b';
      L.efx.shadowAlpha=L.shShadowAlpha!==undefined?L.shShadowAlpha:1;
      L.efx.shadowDist=Math.round(9*amt);
      L.efx.shadowAngle=63;
    }
  }
  return L.efx;
}

function getShadowParams(L){
  const efx=ensureLayerEffects(L);
  if(efx.shadowType&&efx.shadowType!=='none'){
    const rad=(efx.shadowAngle||0)*Math.PI/180;
    const dist=efx.shadowDist||0;
    return{
      active:true,
      blur:efx.shadowBlur||0,
      ox:Math.cos(rad)*dist,
      oy:Math.sin(rad)*dist,
      color:rgbaStr(efx.shadowCol||'#000000',efx.shadowAlpha!==undefined?efx.shadowAlpha:0.5)
    };
  }
  if(L.kind==='shape'&&(L.shShadow||0)>0){
    const amt=L.shShadow/100;
    const shAlpha=L.shShadowAlpha!==undefined?L.shShadowAlpha:1;
    return{
      active:true,
      blur:24*amt,
      ox:4*amt,
      oy:8*amt,
      color:shAlpha<1?rgbaStr(L.shShadowCol||'#1e1b4b',shAlpha):(L.shShadowCol||'#1e1b4b')
    };
  }
  return{active:false,blur:0,ox:0,oy:0,color:'transparent'};
}

function getBlendComposite(L){
  const efx=ensureLayerEffects(L);
  const found=BLEND_MODES.find(b=>b[0]===efx.blend);
  return found?found[2]:'source-over';
}

let _toneCanvas=null,_toneCtx=null;
function getTonedCanvas(srcCanvas,L){
  const efx=ensureLayerEffects(L);
  if(!efx.tone||efx.tone==='none')return srcCanvas;
  const shRgb=hex2(efx.toneSh||'#000000')||[0,0,0];
  const hiRgb=hex2(efx.toneHi||'#ffffff')||[255,255,255];
  const mix=efx.toneMix!==undefined?efx.toneMix:1;

  const w=srcCanvas.width,h=srcCanvas.height;
  if(!_toneCanvas){_toneCanvas=document.createElement('canvas');_toneCtx=_toneCanvas.getContext('2d',{willReadFrequently:true})}
  if(_toneCanvas.width!==w||_toneCanvas.height!==h){_toneCanvas.width=w;_toneCanvas.height=h}
  _toneCtx.clearRect(0,0,w,h);
  _toneCtx.drawImage(srcCanvas,0,0);
  const imgData=_toneCtx.getImageData(0,0,w,h);
  const d=imgData.data;
  const invMix=1-mix;
  for(let i=0;i<d.length;i+=4){
    if(d[i+3]===0)continue;
    const r=d[i],g=d[i+1],b=d[i+2];
    const lum=(0.299*r+0.587*g+0.114*b)/255;
    const tr=shRgb[0]+(hiRgb[0]-shRgb[0])*lum;
    const tg=shRgb[1]+(hiRgb[1]-shRgb[1])*lum;
    const tb=shRgb[2]+(hiRgb[2]-shRgb[2])*lum;
    d[i]=Math.round(r*invMix+tr*mix);
    d[i+1]=Math.round(g*invMix+tg*mix);
    d[i+2]=Math.round(b*invMix+tb*mix);
  }
  _toneCtx.putImageData(imgData,0,0);
  return _toneCanvas;
}

const SHAPES_DEF=[
  ['rect','Cuadrado','<rect x="4" y="4" width="16" height="16" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6"/>'],
  ['rrect','Redondeado','<rect x="4" y="5" width="16" height="14" rx="4" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6"/>'],
  ['circle','Círculo','<circle cx="12" cy="12" r="8" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6"/>'],
  ['line','Línea','<line x1="4" y1="12" x2="20" y2="12" stroke="#4b5563" stroke-width="2.2" stroke-linecap="round"/>'],
  ['tri','Triángulo','<polygon points="12,4 20,19 4,19" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['rtri','Triángulo rect.','<polygon points="5,4 5,20 20,20" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['diamond','Rombo','<polygon points="12,3 21,12 12,21 3,12" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['pent','Pentágono','<polygon points="12,3 21,10 17,20 7,20 3,10" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['hex','Hexágono','<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['oct','Octágono','<polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['star5','Estrella','<polygon points="12,2.5 14.9,8.6 21.5,9.5 16.7,14.1 17.9,20.7 12,17.5 6.1,20.7 7.3,14.1 2.5,9.5 9.1,8.6" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['star4','Destello','<path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['heart','Corazón','<path d="M12 20.5s-7.5-4.8-9.2-9.5A5.2 5.2 0 0 1 12 6.2a5.2 5.2 0 0 1 9.2 4.8c-1.7 4.7-9.2 9.5-9.2 9.5z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['bubble','Globo','<path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['sbubble','Globo oval','<path d="M12 4c5.5 0 9.5 3.1 9.5 7s-4 7-9.5 7c-1.4 0-2.7-.2-3.9-.6L4 19.5l1.3-3.4C3.8 14.8 2.5 13 2.5 11c0-3.9 4-7 9.5-7z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['cloud','Nube','<path d="M6.5 18h11a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 7.5 4 4 0 0 0 6.5 18z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['semi','Semicírculo','<path d="M4 16a8 8 0 0 1 16 0Z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6" stroke-linejoin="round"/>'],
  ['arrow','Flecha','<polygon points="3,9 14,9 14,5 21,12 14,19 14,15 3,15" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['moon','Luna','<path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.3A7 7 0 0 1 15.5 3.5z" fill="#d1d5db" stroke="#4b5563" stroke-width="1.5" stroke-linejoin="round"/>'],
  ['smile','Carita','<circle cx="12" cy="12" r="8.5" fill="#d1d5db" stroke="#4b5563" stroke-width="1.6"/><circle cx="9.2" cy="10" r="1" fill="#4b5563"/><circle cx="14.8" cy="10" r="1" fill="#4b5563"/><path d="M8.8 14.2a4.2 4.2 0 0 0 6.4 0" fill="none" stroke="#4b5563" stroke-width="1.6" stroke-linecap="round"/>']
];

function buildPolyPath(ctx,pts){
  ctx.beginPath();
  pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
  ctx.closePath();
}
function starPoints(cx,cy,spikes,outerRx,outerRy,innerRx,innerRy){
  const pts=[];let rot=Math.PI/2*3,step=Math.PI/spikes;
  for(let i=0;i<spikes;i++){
    pts.push([cx+Math.cos(rot)*outerRx,cy+Math.sin(rot)*outerRy]);rot+=step;
    pts.push([cx+Math.cos(rot)*innerRx,cy+Math.sin(rot)*innerRy]);rot+=step;
  }
  return pts;
}
function regularPoly(cx,cy,sides,rx,ry,rotOffset=-Math.PI/2){
  const pts=[];
  for(let i=0;i<sides;i++){
    const a=rotOffset+i*2*Math.PI/sides;
    pts.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry]);
  }
  return pts;
}
function traceShapePath(ctx,L){
  const w=L.w,h=L.h,hw=w/2,hh=h/2;
  const maxRad=Math.min(hw,hh);
  const rad=clamp((L.rd||0)/100*maxRad,0,maxRad);
  switch(L.shape){
    case'rect':
      ctx.beginPath();
      if(rad>0&&ctx.roundRect)ctx.roundRect(-hw,-hh,w,h,rad);else ctx.rect(-hw,-hh,w,h);
      break;
    case'rrect':{
      const r=Math.max(rad,Math.min(w,h)*0.22);
      ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(-hw,-hh,w,h,r);else ctx.rect(-hw,-hh,w,h);
      break;
    }
    case'circle':
      ctx.beginPath();ctx.ellipse(0,0,hw,hh,0,0,Math.PI*2);break;
    case'line':
      ctx.beginPath();ctx.moveTo(-hw,0);ctx.lineTo(hw,0);break;
    case'tri':
      buildPolyPath(ctx,[[0,-hh],[hw,hh],[-hw,hh]]);break;
    case'rtri':
      buildPolyPath(ctx,[[-hw,-hh],[-hw,hh],[hw,hh]]);break;
    case'diamond':
      buildPolyPath(ctx,[[0,-hh],[hw,0],[0,hh],[-hw,0]]);break;
    case'pent':
      buildPolyPath(ctx,regularPoly(0,0,5,hw,hh));break;
    case'hex':
      buildPolyPath(ctx,regularPoly(0,0,6,hw,hh));break;
    case'oct':
      buildPolyPath(ctx,regularPoly(0,0,8,hw,hh,-Math.PI/8));break;
    case'star5':
      buildPolyPath(ctx,starPoints(0,0,5,hw,hh,hw*0.44,hh*0.44));break;
    case'star4':
      buildPolyPath(ctx,starPoints(0,0,4,hw,hh,hw*0.3,hh*0.3));break;
    case'heart':{
      ctx.beginPath();
      const topY=-hh*0.42;
      ctx.moveTo(0,hh*0.92);
      ctx.bezierCurveTo(-hw*1.15,hh*0.2,-hw*1.05,-hh*0.85,0,topY);
      ctx.bezierCurveTo(hw*1.05,-hh*0.85,hw*1.15,hh*0.2,0,hh*0.92);
      ctx.closePath();
      break;
    }
    case'bubble':{
      const bh=h*0.78,r=Math.min(Math.max(rad,14),hw*0.48,bh*0.48);
      ctx.beginPath();
      ctx.moveTo(-hw+r,-hh);ctx.lineTo(hw-r,-hh);ctx.quadraticCurveTo(hw,-hh,hw,-hh+r);
      ctx.lineTo(hw,-hh+bh-r);ctx.quadraticCurveTo(hw,-hh+bh,hw-r,-hh+bh);
      ctx.lineTo(-hw+w*0.36,-hh+bh);ctx.lineTo(-hw+w*0.18,hh);ctx.lineTo(-hw+w*0.22,-hh+bh);
      ctx.lineTo(-hw+r,-hh+bh);ctx.quadraticCurveTo(-hw,-hh+bh,-hw,-hh+bh-r);
      ctx.lineTo(-hw,-hh+r);ctx.quadraticCurveTo(-hw,-hh,-hw+r,-hh);
      ctx.closePath();
      break;
    }
    case'sbubble':{
      ctx.beginPath();
      ctx.ellipse(0,-hh*0.12,hw*0.96,hh*0.76,0,0,Math.PI*2);
      break;
    }
    case'cloud':{
      ctx.save();
      ctx.scale(hw/75,hh/75);
      ctx.beginPath();
      ctx.arc(-75*0.42,75*0.12,75*0.36,Math.PI*0.5,Math.PI*1.45);
      ctx.arc(-75*0.08,-75*0.24,75*0.42,Math.PI*1.05,Math.PI*1.92);
      ctx.arc(75*0.42,75*0.06,75*0.36,Math.PI*1.5,Math.PI*0.5);
      ctx.closePath();
      ctx.restore();
      break;
    }
    case'semi':{
      ctx.beginPath();
      ctx.ellipse(0,hh*0.35,hw,h*0.75,0,Math.PI,0);
      ctx.closePath();
      break;
    }
    case'arrow':{
      buildPolyPath(ctx,[[-hw,-hh*0.38],[hw*0.18,-hh*0.38],[hw*0.18,-hh*0.85],[hw,0],[hw*0.18,hh*0.85],[hw*0.18,hh*0.38],[-hw,hh*0.38]]);
      break;
    }
    case'moon':{
      ctx.save();
      ctx.scale(hw/75,hh/75);
      const r=75*0.92;
      ctx.beginPath();
      ctx.arc(0,0,r,0.45*Math.PI,1.65*Math.PI);
      ctx.quadraticCurveTo(-r*0.1,0,Math.cos(0.45*Math.PI)*r,Math.sin(0.45*Math.PI)*r);
      ctx.closePath();
      ctx.restore();
      break;
    }
    case'smile':{
      ctx.beginPath();ctx.ellipse(0,0,hw*0.94,hh*0.94,0,0,Math.PI*2);
      break;
    }
    default:
      ctx.beginPath();ctx.rect(-hw,-hh,w,h);
  }
}

function getFillStyle(L,ctx){
  const alpha=L.fillAlpha!==undefined?L.fillAlpha:1;
  if(L.gradCfg){
    const cfg=L.gradCfg,hw=L.w/2,hh=L.h/2;
    const g=cfg.type==='linear'
      ?ctx.createLinearGradient(-hw,0,hw,0)
      :ctx.createRadialGradient(0,0,0,0,0,Math.max(hw,hh));
    const sorted=[...cfg.stops].sort((a,b)=>a.pos-b.pos);
    sorted.forEach(st=>g.addColorStop(clamp(st.pos,0,1),rgbaStr(st.col,alpha)));
    return g;
  }
  const base=L.col||'#e5e7eb';
  return alpha<1?rgbaStr(base,alpha):base;
}

function drawShapeLayer(L,ctx=sx){
  ctx.save();
  const sh=getShadowParams(L);
  if(sh.active){
    ctx.shadowColor=sh.color;
    ctx.shadowBlur=sh.blur;
    ctx.shadowOffsetX=sh.ox;
    ctx.shadowOffsetY=sh.oy;
  }
  traceShapePath(ctx,L);
  const hasFill=L.shape!=='line'&&L.col&&L.col!=='transparent';
  if(hasFill){
    ctx.fillStyle=getFillStyle(L,ctx);
    ctx.fill();
    ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
  }

  if(L.shape==='smile'){
    const rx=L.w*0.47,ry=L.h*0.47;
    const bAlpha=L.borderAlpha!==undefined?L.borderAlpha:1;
    const baseEc=(L.bcol&&L.bcol!=='transparent')?L.bcol:'#1e1b4b';
    const ec=bAlpha<1?rgbaStr(baseEc,bAlpha):baseEc;
    ctx.save();
    ctx.fillStyle=ec;ctx.strokeStyle=ec;ctx.lineWidth=Math.max(2,Math.min(rx,ry)*0.09);ctx.lineCap='round';
    ctx.beginPath();ctx.arc(-rx*0.32,-ry*0.18,Math.min(rx,ry)*0.09,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(rx*0.32,-ry*0.18,Math.min(rx,ry)*0.09,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(0,ry*0.08,rx*0.44,ry*0.44,0,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
    ctx.restore();
  }

  const bw=L.bwidth||0;
  const bstyle=L.bstyle||'solid';
  if((bw>0&&bstyle!=='none'&&L.bcol&&L.bcol!=='transparent')||L.shape==='line'){
    const bAlpha=L.borderAlpha!==undefined?L.borderAlpha:1;
    const rawStroke=(L.bcol&&L.bcol!=='transparent')?L.bcol:(L.col&&L.col!=='transparent'?L.col:'#1e1b4b');
    ctx.strokeStyle=bAlpha<1?rgbaStr(rawStroke,bAlpha):rawStroke;
    ctx.lineWidth=Math.max(L.shape==='line'?4:1,bw);
    ctx.lineJoin='round';
    ctx.lineCap='round';
    if(bstyle==='dashed')ctx.setLineDash([ctx.lineWidth*2.2,ctx.lineWidth*1.6]);
    else if(bstyle==='dotted')ctx.setLineDash([ctx.lineWidth*0.2,ctx.lineWidth*1.8]);
    else ctx.setLineDash([]);
    ctx.stroke();
  }
  ctx.restore();
}
function addShapeLayer(shId,shName){
  snap();
  const isLine=shId==='line';
  const L={
    kind:'shape',shape:shId,name:shName,
    col:isLine?'transparent':'#e5e7eb',fillAlpha:1,
    bcol:'#1e1b4b',borderAlpha:1,bwidth:isLine?8:4,bstyle:'solid',
    shShadow:0,shShadowCol:'#1e1b4b',shShadowAlpha:1,rd:0,
    efx:{shadowType:'none',shadowBlur:16,shadowCol:'#000000',shadowAlpha:0.45,shadowAngle:45,shadowDist:8,blend:'normal',tone:'none',toneSh:'#1e3a8a',toneHi:'#34d399',toneMix:1},
    x:W/2,y:H/2,w:isLine?200:150,h:isLine?24:150,
    sc:100,rot:0,op:100,fh:false,fv:false,locked:false,vis:true,st:0,en:T,
    inT:'none',inD:.6,inE:'out',lpT:'none',lpS:1,lpI:50,outT:'none',outD:.6,outE:'out'
  };
  const pool=activeGroup?(activeGroup.children||layers):layers;
  if(activeGroup){
    L.x=0;L.y=0;
  }
  pool.push(L);
  sel=L;selSet=[L];multiMode=false;
  openPanel(null);
  renderAll();
}
function renderShapesGrid(){
  $('shapesgrid').innerHTML=SHAPES_DEF.map(([id,lbl,svg])=>`
    <button class="sh-card" data-sh="${id}" data-shname="${lbl}" title="${lbl}">
      <svg viewBox="0 0 24 24">${svg}</svg>
    </button>`).join('');
  $('shapesgrid').querySelectorAll('.sh-card').forEach(b=>b.onclick=()=>{
    addShapeLayer(b.dataset.sh,b.dataset.shname);
  });
}

function ensureTextEffects(L){
  if(!Array.isArray(L.tefxList)){
    L.tefxList=(L.tefx&&L.tefx!=='none')?[L.tefx]:[];
  }
  if(!L.tefxCfg){
    L.tefxCfg={
      shadow:{amt:L.tefxAmt||50,col:L.tefxCol||'#7c3aed',alpha:1},
      float:{amt:L.tefxAmt||50,col:L.tefxCol||'#0f172a',alpha:1},
      outline:{amt:L.tefxAmt||50,col:L.tefxCol||'#7c3aed',alpha:1},
      neon:{amt:L.tefxAmt||50,col:L.tefxCol||'#7c3aed',alpha:1},
      echo:{amt:L.tefxAmt||50,col:L.tefxCol||'#7c3aed',alpha:1},
      offset:{amt:L.tefxAmt||50,col:L.tefxCol||'#7c3aed',alpha:1},
      bg:{amt:L.tefxAmt||50,col:L.tefxCol||'#fde047',alpha:1}
    };
  }
  return L.tefxList;
}
function getTextFont(L){
  return`${L.italic?'italic ':''}${L.bold?'700 ':'400 '}${L.fs}px "${L.ff}", sans-serif`;
}
function wrapLinesToWidth(ctx,raw,ls,maxInnerW){
  const rawLines=raw.split('\n');
  if(!maxInnerW||maxInnerW<=20)return rawLines;
  const out=[];
  rawLines.forEach(line=>{
    if(!line){out.push('');return}
    const chars=[...line];
    let cur='',curW=0;
    for(let i=0;i<chars.length;i++){
      const ch=chars[i];
      const cw=ctx.measureText(ch).width+(cur.length>0?ls:0);
      if(cur.length>0&&curW+cw>maxInnerW){
        out.push(cur);cur=ch;curW=ctx.measureText(ch).width;
      }else{cur+=ch;curW+=cw}
    }
    out.push(cur);
  });
  return out;
}
function measureTextLayer(L){
  ensureTextEffects(L);
  sx.save();sx.font=getTextFont(L);
  const raw=L.upper?(L.txt||'').toUpperCase():(L.txt||'');
  const innerLimit=L.boxW?Math.max(24,L.boxW-24):0;
  const lines=wrapLinesToWidth(sx,raw,L.ls||0,innerLimit);
  let maxW=24;
  lines.forEach(line=>{
    const chars=[...line];let w=0;
    chars.forEach((ch,idx)=>{w+=sx.measureText(ch).width+(idx<chars.length-1?(L.ls||0):0)});
    if(w>maxW)maxW=w;
  });
  sx.restore();
  const lh=L.fs*(L.lh||1.15);
  L._lines=lines;
  L.w=L.boxW?Math.max(24,L.boxW):Math.max(24,maxW+24);
  L.h=Math.max(16,lines.length*lh+16);
}
function drawTextLayer(L,ctx=sx){
  measureTextLayer(L);
  const fxList=ensureTextEffects(L);
  ctx.font=getTextFont(L);
  ctx.textAlign='left';ctx.textBaseline='middle';
  const lines=L._lines||(L.upper?(L.txt||'').toUpperCase():(L.txt||'')).split('\n');
  const lh=L.fs*(L.lh||1.15);
  const totH=lines.length*lh;

  if(fxList.includes('bg')){
    const cfg=L.tefxCfg.bg||{amt:50,col:'#fde047',alpha:1};
    const pad=Math.round((cfg.amt||50)/100*14)+6;
    const bgA=cfg.alpha!==undefined?cfg.alpha:1;
    ctx.save();
    ctx.fillStyle=bgA<1?rgbaStr(cfg.col||'#fde047',bgA):(cfg.col||'#fde047');
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-L.w/2-pad/2,-L.h/2-pad/2,L.w+pad,L.h+pad,12);else ctx.rect(-L.w/2-pad/2,-L.h/2-pad/2,L.w+pad,L.h+pad);
    ctx.fill();
    ctx.restore();
  }

  lines.forEach((line,li)=>{
    const chars=[...line];
    let lw=0;
    chars.forEach((ch,idx)=>{lw+=ctx.measureText(ch).width+(idx<chars.length-1?(L.ls||0):0)});
    let startX=-lw/2;
    if(L.align==='left')startX=-L.w/2+12;
    if(L.align==='right')startX=L.w/2-12-lw;
    const cy=-totH/2+lh*(li+0.5);

    const paintLine=(ox,oy,fillCol,strokeCol,sw,blur,blurCol)=>{
      ctx.save();
      if(blur){ctx.shadowColor=blurCol;ctx.shadowBlur=blur}
      let cx=startX+ox;
      chars.forEach(ch=>{
        if(strokeCol){ctx.lineWidth=sw;ctx.lineJoin='round';ctx.strokeStyle=strokeCol;ctx.strokeText(ch,cx,cy+oy)}
        if(fillCol){ctx.fillStyle=fillCol;ctx.fillText(ch,cx,cy+oy)}
        cx+=ctx.measureText(ch).width+(L.ls||0);
      });
      ctx.restore();
    };

    const col=L.col==='transparent'?'rgba(0,0,0,0)':getFillStyle(L,ctx);

    fxList.forEach(ef=>{
      if(ef==='bg')return;
      const cfg=L.tefxCfg[ef]||{amt:50,col:'#7c3aed',alpha:1};
      const efA=cfg.alpha!==undefined?cfg.alpha:1;
      const rawEcol=cfg.col||'#7c3aed';
      const ecol=efA<1?rgbaStr(rawEcol,efA):rawEcol;
      const amt=(cfg.amt||50)/50;
      if(ef==='shadow')paintLine(3*amt,4*amt,ecol,null,0,4*amt,ecol);
      else if(ef==='float')paintLine(0,8*amt,'rgba(15,23,42,0.38)',null,0,12*amt,'rgba(15,23,42,0.45)');
      else if(ef==='echo'){
        ctx.save();ctx.globalAlpha*=.22;paintLine(8*amt,8*amt,ecol,null,0,0,null);ctx.restore();
        ctx.save();ctx.globalAlpha*=.45;paintLine(4*amt,4*amt,ecol,null,0,0,null);ctx.restore();
      }else if(ef==='offset')paintLine(4*amt,4*amt,ecol,null,0,0,null);
    });

    const hasOutline=fxList.includes('outline');
    const hasNeon=fxList.includes('neon');
    const outCfg=L.tefxCfg.outline||{amt:50,col:'#7c3aed',alpha:1};
    const neonCfg=L.tefxCfg.neon||{amt:50,col:'#7c3aed',alpha:1};
    const outCol=(outCfg.alpha!==undefined&&outCfg.alpha<1)?rgbaStr(outCfg.col||'#7c3aed',outCfg.alpha):(outCfg.col||'#7c3aed');
    const neonCol=(neonCfg.alpha!==undefined&&neonCfg.alpha<1)?rgbaStr(neonCfg.col||'#7c3aed',neonCfg.alpha):(neonCfg.col||'#7c3aed');

    if(hasOutline){
      const oAmt=(outCfg.amt||50)/50;
      paintLine(0,0,null,outCol,Math.max(2,L.fs*0.09*oAmt),0,null);
    }
    if(hasNeon){
      const nAmt=(neonCfg.amt||50)/50;
      paintLine(0,0,L.col==='transparent'?null:col,neonCol,Math.max(1.5,2*nAmt),16*nAmt,neonCol);
    }
    if(!hasNeon){
      paintLine(0,0,col,L.col==='transparent'?outCol:null,L.col==='transparent'?2:0,0,null);
    }

    if(L.underline||L.strike){
      ctx.save();
      ctx.strokeStyle=L.col==='transparent'?outCol:col;
      ctx.lineWidth=Math.max(2,L.fs*0.07);
      if(L.underline){ctx.beginPath();ctx.moveTo(startX,cy+L.fs*0.44);ctx.lineTo(startX+lw,cy+L.fs*0.44);ctx.stroke()}
      if(L.strike){ctx.beginPath();ctx.moveTo(startX,cy);ctx.lineTo(startX+lw,cy);ctx.stroke()}
      ctx.restore();
    }
  });
}

function renderSingleLayer(L,ctx,t){
  if(!L.vis||t<L.st||t>=L.en)return;
  const lt0=t-L.st,lt=lt0+(L.toff||0);let dx=0,dy=0,s=1,r=0,o=L.op/100;
  const ap=a=>{dx+=a[0];dy+=a[1];s*=a[2];r+=a[3];o*=clamp(a[4],0,1)};

  if(L.inT&&L.inT!=='none'&&L.inD>0){
    const pr=clamp(lt0/L.inD,0,1);
    ap(fx(L.inT,L.inT==='blink'?pr:(EASE[L.inE]||EASE.out)(pr)));
  }

  if(L.outT&&L.outT!=='none'&&L.outD>0){
    ap(fx(L.outT,(EASE[L.outE]||EASE.out)(clamp((L.en-t)/L.outD,0,1))));
  }

  if(L.lpT&&L.lpT!=='none'){
    ap(lp(L.lpT,lt,L.lpS||1,(L.lpI||50)/100));
  }

  const k=L.sc/100*Math.max(0,s);
  ctx.save();
  ctx.translate(L.x+dx,L.y+dy);
  ctx.rotate((L.rot+r)*Math.PI/180);
  ctx.scale(k,k);
  ctx.globalAlpha*=o;
  if(L.kind==='group'){
    if(Array.isArray(L.children)){
      L.children.forEach(ch=>renderSingleLayer(ch,ctx,t));
    }
  }else if(L.kind==='text'){
    ctx.scale(L.fh?-1:1,L.fv?-1:1);
    drawTextLayer(L,ctx);
  }else if(L.kind==='shape'){
    ctx.globalCompositeOperation=getBlendComposite(L);
    ctx.scale(L.fh?-1:1,L.fv?-1:1);
    drawShapeLayer(L,ctx);
  }else{
    ctx.globalCompositeOperation=getBlendComposite(L);
    const cl=(L.cl||0)*L.w,cr=(L.cr||0)*L.w,ct=(L.ct||0)*L.h,cb=(L.cb||0)*L.h;
    const cw=Math.max(1,L.w-cl-cr),ch=Math.max(1,L.h-ct-cb);
    const rad=((L.rd||0)/100)*(Math.min(cw,ch)/2);
    const sh=getShadowParams(L);
    const srcFrame=getTonedCanvas(frameAt(L,lt),L);

    if(sh.active){
      ctx.save();
      ctx.shadowColor=sh.color;
      ctx.shadowBlur=sh.blur;
      ctx.shadowOffsetX=sh.ox;
      ctx.shadowOffsetY=sh.oy;
      ctx.beginPath();
      if(rad>0&&ctx.roundRect)ctx.roundRect(-L.w/2+cl,-L.h/2+ct,cw,ch,rad);
      else ctx.rect(-L.w/2+cl,-L.h/2+ct,cw,ch);
      ctx.clip();
      ctx.scale(L.fh?-1:1,L.fv?-1:1);
      ctx.drawImage(srcFrame,-L.w/2,-L.h/2);
      ctx.restore();
    }else{
      ctx.beginPath();
      if(rad>0&&ctx.roundRect)ctx.roundRect(-L.w/2+cl,-L.h/2+ct,cw,ch,rad);
      else ctx.rect(-L.w/2+cl,-L.h/2+ct,cw,ch);
      ctx.clip();
      ctx.scale(L.fh?-1:1,L.fv?-1:1);
      ctx.drawImage(srcFrame,-L.w/2,-L.h/2);
    }
  }
  ctx.restore();
}

function renderTo(ctx,t,forceOpaqueBg=false){
  renderSceneTo(ctx,t,forceOpaqueBg,{layers,aBg,aBgRGB});
}
function render(t){renderTo(sx,t,false)}

/* AJUSTE 6: Bucle de reproducción que soporta la vista previa puntual desde el punto actual de la línea de tiempo */
function aloop(ts){
  if(playing){
    const TT0=projT(),g0=((ts-t0)/1000)%TT0,i0=sceneIdxAt(g0);
    if(i0!==curScene)switchScene(i0,0);
    tm=g0-sceneStart(i0);
  }
  else if(animPreview){
    const P=animPreview,el=(ts-P.startTs)/1000,rg=previewRange(P.L,P.tab,P.restoreT);
    if(el<rg[1]-rg[0])tm=rg[0]+el;
    else{tm=P.restoreT;animPreview=null}
  }
  renderView();drawSel();placeCtx();
  const TTg=projT(),Gg=sceneStart(curScene)+tm;
  $('ascrub').value=Gg/TTg*1000;
  $('atime').textContent=fmtClock(Gg);
  $('atot').textContent=fmtClock(TTg);
  const ph=$('ph');if(ph)ph.style.left=clamp(Gg/TTg,0,1)*100+'%';
  tlTick();
  requestAnimationFrame(aloop);
}
requestAnimationFrame(aloop);

/* Capas a la derecha */
let sideDrag=null;
function renderSideLayers(){
  const box=$('sidelayers');
  const pool=activeGroup?(activeGroup.children||[]):layers;
  box.classList.toggle('on',sideOpen&&pool.length>0);
  if(!sideOpen||!pool.length){box.innerHTML='';return}
  const rev=[...pool].reverse();
  box.innerHTML=rev.map(L=>{
    const idx=pool.indexOf(L);
    const isSel=sel===L||selSet.includes(L);
    let body='';
    if(L.kind==='group'){
      body=`<div class="sl-grp-stack"><div>G</div><div>${(L.children||[]).length}</div><div>◆</div><div>📁</div></div>`;
    }else if(L.kind==='text')body=`<div class="sl-txt-prev" style="font-family:'${L.ff}',sans-serif">${esc(L.txt||'Texto')}</div>`;
    else if(L.kind==='shape'){
      const def=SHAPES_DEF.find(x=>x[0]===L.shape);
      body=`<svg viewBox="0 0 24 24" style="width:32px;height:32px">${def?def[2]:''}</svg>`;
    }else body=`<img src="${L.thumb}" alt="">`;
    return`<div class="sl-item ${isSel?'on':''} ${!L.vis?'off':''}" data-i="${idx}" title="${esc(L.kind==='text'?L.txt:L.name)}">
      ${body}${L.locked?'<span class="sl-badge">🔒</span>':''}</div>`;
  }).join('')+`<button class="sl-close" id="slclose" title="Ocultar capas">✕</button>`;
}
$('sidelayers').onpointerdown=e=>{
  if(e.target.closest('#slclose')){sideOpen=false;renderAll();return}
  const it=e.target.closest('.sl-item');if(!it)return;
  const idx=+it.dataset.i;
  sideDrag={idx,el:it,y0:e.clientY,moved:false,targetIdx:idx};
  it.setPointerCapture(e.pointerId);
};
$('sidelayers').onpointermove=e=>{
  if(!sideDrag)return;
  if(!sideDrag.moved&&Math.abs(e.clientY-sideDrag.y0)>6){sideDrag.moved=true;sideDrag.el.classList.add('dragging')}
  if(!sideDrag.moved)return;
  const items=[...$('sidelayers').querySelectorAll('.sl-item')];
  items.forEach(x=>x.classList.remove('drop-above','drop-below'));
  for(const el of items){
    if(el===sideDrag.el)continue;
    const r=el.getBoundingClientRect();
    if(e.clientY>=r.top&&e.clientY<=r.bottom){
      const above=e.clientY<r.top+r.height/2;
      el.classList.add(above?'drop-above':'drop-below');
      sideDrag.targetIdx=+el.dataset.i;sideDrag.placeAbove=above;break;
    }
  }
};
$('sidelayers').onpointerup=()=>{
  if(!sideDrag)return;
  const{idx,el,moved,targetIdx,placeAbove}=sideDrag;
  el.classList.remove('dragging');
  $('sidelayers').querySelectorAll('.sl-item').forEach(x=>x.classList.remove('drop-above','drop-below'));
  sideDrag=null;
  const pool=activeGroup?(activeGroup.children||layers):layers;
  if(!moved){
    const L=pool[idx];
    if(multiMode){
      if(selSet.includes(L))selSet=selSet.filter(x=>x!==L);else selSet.push(L);
      sel=selSet[selSet.length-1]||null;renderAll();return;
    }
    if(sel===L){sel=null;selSet=[];openPanel(null)}else{sel=L;selSet=[L];if(panel&&!['capas','export'].includes(panel))openPanel(null)}
    menuOpen=false;$('ctxmenu').classList.remove('on');renderAll();return;
  }
  if(targetIdx!==undefined&&targetIdx!==idx){
    snap();
    const[item]=pool.splice(idx,1);
    const visualOrder=[...pool].reverse();
    const refLayer=pool[targetIdx>idx?targetIdx-1:targetIdx];
    const vPos=visualOrder.indexOf(refLayer);
    visualOrder.splice(placeAbove?vPos:vPos+1,0,item);
    const next=visualOrder.reverse();
    if(activeGroup)activeGroup.children=next;else layers=next;
    sel=item;selSet=[item];renderAll();toast('Orden de capas actualizado');
  }
};

const ICONS={
  cam:'<svg viewBox="0 0 24 24"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
  txt:'<svg viewBox="0 0 24 24"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
  shapes:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><circle cx="17.5" cy="7" r="4"/><polygon points="7.5,14 12,21 3,21"/><path d="M14 14h7v7h-7z"/></svg>',
  size:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  layers:'<svg viewBox="0 0 24 24"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  bg:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
  round:'<svg viewBox="0 0 24 24"><path d="M4 20V11a7 7 0 0 1 7-7h9"/></svg>',
  anim:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>',
  opac:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2" stroke-dasharray="2 2"/></svg>',
  pos:'<svg viewBox="0 0 24 24"><polyline points="9 6 12 3 15 6"/><polyline points="9 18 12 21 15 18"/><polyline points="6 9 3 12 6 15"/><polyline points="18 9 21 12 18 15"/><rect x="10" y="10" width="4" height="4" rx="1"/></svg>',
  align:'<svg viewBox="0 0 24 24"><line x1="4" y1="3" x2="4" y2="21"/><rect x="8" y="6" width="12" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/></svg>',
  bstyle:'<svg viewBox="0 0 24 24"><path d="M3 8c3-3 6 3 9 0s6 3 9 0"/><path d="M3 16c3-3 6 3 9 0s6 3 9 0"/></svg>',
  bwidth:'<svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6" stroke-width="1.5"/><line x1="4" y1="12" x2="20" y2="12" stroke-width="2.6"/><line x1="4" y1="18" x2="20" y2="18" stroke-width="4"/></svg>',
  del:'<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg>',
  tedit:'<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h8"/></svg>',
  tfont:'<svg viewBox="0 0 24 24"><path d="M3 19 8 5l5 14M4.5 15h7"/><path d="M16 13a3 3 0 1 0 5 2.2V11v8"/></svg>',
  tsize:'<svg viewBox="0 0 24 24"><polyline points="4 6 4 4 16 4 16 6"/><line x1="10" y1="4" x2="10" y2="20"/><line x1="7" y1="20" x2="13" y2="20"/><polyline points="16 12 16 10 22 10 22 12"/><line x1="19" y1="10" x2="19" y2="20"/></svg>',
  tstyle:'<svg viewBox="0 0 24 24"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>',
  talign:'<svg viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
  tspace:'<svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="18" x2="20" y2="18"/><polyline points="9 10 12 7 15 10"/><polyline points="9 14 12 17 15 14"/></svg>',
  tefx:'<svg viewBox="0 0 24 24"><path d="M5 17 15 7"/><path d="m14 4 6 6"/><path d="M5 7h4M7 5v4M17 15h4M19 13v4"/></svg>'
};
ICONS.tlsplit='<svg viewBox="0 0 24 24"><path d="M12 3v18"/><path d="M7 8 3 12l4 4"/><path d="m17 8 4 4-4 4"/></svg>';
ICONS.tltrims='<svg viewBox="0 0 24 24"><path d="M4 4v16"/><path d="M8 12h12"/><path d="m16 8 4 4-4 4"/></svg>';
ICONS.tltrime='<svg viewBox="0 0 24 24"><path d="M20 4v16"/><path d="M16 12H4"/><path d="m8 8-4 4 4 4"/></svg>';
ICONS.tldup='<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/><path d="M14 11v6M11 14h6"/></svg>';
ICONS.tldur='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
ICONS.scclock='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
function renderFooter(){
  tlSync();
  if(scSel&&(sel||selSet.length||tlSel)){scSel=false;if(panel==='scdur')openPanel(null)}
  const hasSel=selSet.length>0||!!sel||!!tlSel||scSel;
  $('fclose').classList.toggle('on',hasSel);
  const dotStyle=aBg?`background:${rgb2(aBgRGB)}`:'';
  if(!hasSel){
    $('fscroll').innerHTML=`
      <button class="fitem" data-f="add">${ICONS.cam}<span>Cargar</span></button>
      <button class="fitem" data-f="addtext">${ICONS.txt}<span>Texto</span></button>
      <button class="fitem ${panel==='shapes'?'on':''}" data-f="shapes">${ICONS.shapes}<span>Elementos</span></button>
      <button class="fitem ${panel==='size'?'on':''}" data-f="size">${ICONS.size}<span>Cambiar tamaño</span></button>
      <button class="fitem ${panel==='canvasbg'?'on':''}" data-f="canvasbg"><span class="cdot" style="${dotStyle}"></span><span>Color de fondo</span></button>
      <button class="fitem ${sideOpen?'on':''}" data-f="capas">${ICONS.layers}<span>Capas</span></button>`;
  }else if(scSel&&!tlSel&&!sel&&!selSet.length){
    const si=splitSceneInfo();
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='scdur'?'on':''}" id="scf_dur" data-f="sc_dur">${ICONS.scclock}<span>Duración de la escena</span></button>
      <button class="fitem ${si.can?'':'dis'}" id="scf_split" data-f="sc_split">${ICONS.tlsplit}<span>Dividir escena</span></button>
      <button class="fitem" id="scf_dup" data-f="sc_dup">${ICONS.tldup}<span>Duplicar escena</span></button>
      <button class="fitem danger" id="scf_del" data-f="sc_del">${ICONS.del}<span>Eliminar escena</span></button>`;
  }else if(tlSel){
    const ti=tlInfo();
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='tldur'?'on':''}" data-f="tl_dur">${ICONS.tldur}<span>Duración</span></button>
      <button class="fitem ${panel==='anim'?'on':''}" id="tlf_anim" data-f="anim">${ICONS.anim}<span>Animación</span></button>
      <button class="fitem" id="tlf_dup" data-f="tl_dup">${ICONS.tldup}<span>Duplicar</span></button>
      <button class="fitem ${ti.split?'':'dis'}" id="tlf_split" data-f="tl_split">${ICONS.tlsplit}<span>Dividir</span></button>
      <button class="fitem ${ti.ts?'':'dis'}" id="tlf_trims" data-f="tl_trims">${ICONS.tltrims}<span>Recortar inicio</span></button>
      <button class="fitem ${ti.te?'':'dis'}" id="tlf_trime" data-f="tl_trime">${ICONS.tltrime}<span>Recortar final</span></button>
      <button class="fitem danger" id="tlf_del" data-f="tl_del">${ICONS.del}<span>Eliminar</span></button>`;
  }else if(selSet.length>1){
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='align'?'on':''}" data-f="align">${ICONS.align}<span>Alinear</span></button>
      <button class="fitem ${panel==='opacity'?'on':''}" data-f="opacity">${ICONS.opac}<span>Opacidad</span></button>
      <button class="fitem ${panel==='pos'?'on':''}" data-f="pos">${ICONS.pos}<span>Posición</span></button>
      <button class="fitem danger" data-f="del">${ICONS.del}<span>Eliminar</span></button>`;
  }else if(sel.kind==='group'){
    $('fscroll').innerHTML=`
      <button class="fitem" data-f="enter_group">${ICONS.pos}<span>Entrar al grupo</span></button>
      <button class="fitem" data-f="ungroup">${ICONS.shapes}<span>Desagrupar</span></button>
      <button class="fitem ${panel==='anim'?'on':''}" data-f="anim">${ICONS.anim}<span>Animación</span></button>
      <button class="fitem ${panel==='opacity'?'on':''}" data-f="opacity">${ICONS.opac}<span>Opacidad</span></button>
      <button class="fitem ${panel==='pos'?'on':''}" data-f="pos">${ICONS.pos}<span>Posición</span></button>
      <button class="fitem danger" data-f="del">${ICONS.del}<span>Eliminar</span></button>`;
  }else if(sel.kind==='text'){
    const tc=sel.col==='transparent'?'#ffffff':sel.col;
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='tedit'?'on':''}" data-f="tedit">${ICONS.tedit}<span>Editar texto</span></button>
      <button class="fitem ${panel==='tfont'?'on':''}" data-f="tfont">${ICONS.tfont}<span>Fuente</span></button>
      <button class="fitem ${panel==='tcolor'?'on':''}" data-f="tcolor"><span class="cdot" style="background:${tc}"></span><span>Color</span></button>
      <button class="fitem ${panel==='tsize'?'on':''}" data-f="tsize">${ICONS.tsize}<span>Tamaño</span></button>
      <button class="fitem ${panel==='tstyle'?'on':''}" data-f="tstyle">${ICONS.tstyle}<span>Estilo</span></button>
      <button class="fitem ${panel==='talign'?'on':''}" data-f="talign">${ICONS.talign}<span>Formato</span></button>
      <button class="fitem ${panel==='tspace'?'on':''}" data-f="tspace">${ICONS.tspace}<span>Espaciado</span></button>
      <button class="fitem ${panel==='tefx'||panel==='tefxcolor'?'on':''}" data-f="tefx">${ICONS.tefx}<span>Efectos</span></button>
      <button class="fitem ${panel==='anim'?'on':''}" data-f="anim">${ICONS.anim}<span>Animación</span></button>
      <button class="fitem ${panel==='opacity'?'on':''}" data-f="opacity">${ICONS.opac}<span>Opacidad</span></button>
      <button class="fitem ${panel==='pos'?'on':''}" data-f="pos">${ICONS.pos}<span>Posición</span></button>
      <button class="fitem danger" data-f="del">${ICONS.del}<span>Eliminar</span></button>`;
  }else if(sel.kind==='shape'){
    const fc=sel.col==='transparent'?'#ffffff':sel.col;
    const bc=(sel.bcol&&sel.bcol!=='transparent')?sel.bcol:'#1e1b4b';
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='shcolor'?'on':''}" data-f="shcolor"><span class="cdot" style="background:${fc}"></span><span>Color de la forma</span></button>
      <button class="fitem ${panel==='shbcol'?'on':''}" data-f="shbcol"><span class="cdot" style="background:transparent;border:3px solid ${bc}"></span><span>Color del borde</span></button>
      <button class="fitem ${panel==='shefx'||panel==='shfxcolor'?'on':''}" data-f="shefx">${ICONS.tefx}<span>Efectos</span></button>
      <button class="fitem ${panel==='round'?'on':''}" data-f="round">${ICONS.round}<span>Esquinas</span></button>
      <button class="fitem ${panel==='shbstyle'?'on':''}" data-f="shbstyle">${ICONS.bstyle}<span>Estilo</span></button>
      <button class="fitem ${panel==='shbwidth'?'on':''}" data-f="shbwidth">${ICONS.bwidth}<span>Grosor</span></button>
      <button class="fitem ${panel==='anim'?'on':''}" data-f="anim">${ICONS.anim}<span>Animación</span></button>
      <button class="fitem ${panel==='opacity'?'on':''}" data-f="opacity">${ICONS.opac}<span>Opacidad</span></button>
      <button class="fitem ${panel==='pos'?'on':''}" data-f="pos">${ICONS.pos}<span>Posición</span></button>
      <button class="fitem danger" data-f="del">${ICONS.del}<span>Eliminar</span></button>`;
  }else{
    $('fscroll').innerHTML=`
      <button class="fitem ${panel==='bg'?'on':''}" data-f="bg">${ICONS.bg}<span>Quitar fondo</span></button>
      <button class="fitem ${panel==='imgfx'||panel==='imgfxcolor'?'on':''}" data-f="imgfx">${ICONS.tefx}<span>Efectos</span></button>
      <button class="fitem ${panel==='round'?'on':''}" data-f="round">${ICONS.round}<span>Esquinas</span></button>
      <button class="fitem ${panel==='anim'?'on':''}" data-f="anim">${ICONS.anim}<span>Animación</span></button>
      <button class="fitem ${panel==='opacity'?'on':''}" data-f="opacity">${ICONS.opac}<span>Opacidad</span></button>
      <button class="fitem ${panel==='pos'?'on':''}" data-f="pos">${ICONS.pos}<span>Posición</span></button>
      <button class="fitem danger" data-f="del">${ICONS.del}<span>Eliminar</span></button>`;
  }
}
$('fclose').onclick=()=>{
  if(scSel&&!tlSel&&!sel&&!selSet.length){scSel=false;if(panel==='scdur')openPanel(null);renderAll();return}
  if(tlSel){tlSel=null;menuOpen=false;openPanel(null);renderAll();return}
  if(activeGroup){activeGroup=null;sel=null;selSet=[];multiMode=false;toast('Saliste del grupo');openPanel(null);renderAll();return}
  sel=null;selSet=[];multiMode=false;menuOpen=false;$('ctxmenu').classList.remove('on');openPanel(null);renderAll();
};

const TITLES={
  size:'Cambiar tamaño',canvasbg:'Color de fondo',capas:'Capas',bg:'Quitar fondo',round:'Esquinas redondeadas',
  tldur:'Duración del clip',scdur:'Duración de la escena',opacity:'Opacidad',anim:'Animación',pos:'Posición',export:'Descargar',align:'Alinear',
  shapes:'Elementos',files:'Archivos',shcolor:'Color de la forma',shbcol:'Color del borde',shbstyle:'Estilo de borde',shbwidth:'Grosor del borde',shefx:'Efectos',shfxcolor:'Color de sombra',
  imgfx:'Efectos',imgfxcolor:'Color de efecto',
  tedit:'Editar texto',tfont:'Fuente',tcolor:'Color',tsize:'Tamaño de fuente',
  tstyle:'Estilo de texto',talign:'Formato',tspace:'Espaciado',tefx:'Efectos de texto',tefxcolor:'Color de efecto',trans:'Transición entre escenas'
};

function exitEyedropMode(applyPicked){
  if(!ucpEyeMode)return;
  if(applyPicked&&sel){
    snap();
    applyUnifiedColorValue(panel,ucpEyeColor);
  }
  ucpEyeMode=false;
  ucpEyeDrag=false;
  $('eyeloupe').classList.remove('on');
  if(panel&&COLOR_PANELS.includes(panel)){
    ucpKeepStop=true;
    try{openPanel(panel)}finally{ucpKeepStop=false}
  }
}

function updateColorSheetLayout(){
  const isColor=COLOR_PANELS.includes(panel)||panel==='tfont';
  const sheet=$('sheet');
  sheet.classList.toggle('is-color-sheet',isColor);
  $('app').classList.toggle('color-open',isColor);
  if(isColor){
    requestAnimationFrame(()=>{
      const h=sheet.offsetHeight||270;
      $('app').style.setProperty('--color-sheet-h',h+'px');
    });
  }else{
    $('app').style.removeProperty('--color-sheet-h');
  }
}

function openPanel(p){
  if(ucpEyeMode&&p!==panel){
    ucpEyeMode=false;
    ucpEyeDrag=false;
    $('eyeloupe').classList.remove('on');
  }
  if(p==='tefxcolor'||p==='shfxcolor'||p==='imgfxcolor'){
    if(panel&&panel!=='tefxcolor'&&panel!=='shfxcolor'&&panel!=='imgfxcolor')ucpReturnPanel=panel;
  }else if(p!=='tefxcolor'&&p!=='shfxcolor'&&p!=='imgfxcolor'){
    ucpReturnPanel=null;
  }

  if((p==='shcolor'||p==='tcolor')&&!ucpKeepStop)activeGradStopIdx=0;
  if((p==='shefx'||p==='imgfx')&&panel!==p&&panel!=='shfxcolor'&&panel!=='imgfxcolor'){
    efxCat=null;
    efxCustomSub='blur';
  }

  panel=p;
  if(p!=='anim'){animEdit=false;if(animPreview){tm=animPreview.restoreT;animPreview=null}}

  const isColor=COLOR_PANELS.includes(p);
  const showBack=(p==='anim'&&animEdit)||((p==='shefx'||p==='imgfx')&&!!efxCat)||ucpEyeMode||!!ucpReturnPanel;
  $('shback').classList.toggle('hid',!showBack);
  $('sheyedrop').style.display=(isColor&&!ucpEyeMode)?'flex':'none';
  $('shtitle').textContent=ucpEyeMode?'Cuentagotas':(TITLES[p]||'Opciones');
  document.querySelectorAll('#sheet .pane').forEach(el=>el.classList.toggle('on',el.dataset.p===p));
  $('sheet').style.display=p?((isColor||p==='tfont')?'flex':'block'):'none';

  if(p==='size')syncSizeInputs();
  if(p==='shapes')renderShapesGrid();
  if(p==='shcolor')renderUnifiedColorPanel('shcolor','sc_unified_box');
  if(p==='shbcol')renderUnifiedColorPanel('shbcol','sbc_unified_box');
  if(p==='shfxcolor')renderUnifiedColorPanel('shfxcolor','shfx_unified_box');
  if(p==='imgfxcolor')renderUnifiedColorPanel('imgfxcolor','imgfx_unified_box');
  if(p==='shbstyle'&&sel){$('shbstylechips').querySelectorAll('[data-bs]').forEach(b=>b.classList.toggle('on',(sel.bstyle||'solid')===b.dataset.bs))}
  if(p==='shbwidth'&&sel){$('shbwrng').value=sel.bwidth||0;$('shbwval').textContent=sel.bwidth||0}
  if(p==='shefx'&&sel)renderEffectsPanel('shefxbox');
  if(p==='imgfx'&&sel)renderEffectsPanel('imgfxbox');
  if(p==='bg')initLayerBgUI();
  if(p==='round'&&sel){$('around').value=sel.rd||0;$('aroundv').textContent=(sel.rd||0)+'%'}
  if(p==='opacity'&&sel){$('aopac').value=sel.op;$('aopacv').textContent=sel.op+'%'}
  if(p==='pos')renderPosPanel();
  if(p==='anim')renderAnimPanel();
  if(p==='tedit'&&sel){$('tinput').value=sel.txt;setTimeout(()=>{$('tinput').focus();$('tinput').select()},40)}
  if(p==='tfont')renderFontPanel();
  if(p==='tcolor')renderUnifiedColorPanel('tcolor','tc_unified_box');
  if(p==='tefxcolor')renderUnifiedColorPanel('tefxcolor','tefx_unified_box');
  if(p==='tsize'&&sel){
    if(sel.fs>+$('tsizerng').max)$('tsizerng').max=sel.fs;
    $('tsizerng').value=sel.fs;$('tsizeval').textContent=sel.fs+' pt';
  }
  if(p==='tstyle')renderTextStylePanel();
  if(p==='talign')renderTextAlignPanel();
  if(p==='tspace'&&sel){$('tls').value=sel.ls||0;$('tlsv').textContent=sel.ls||0;$('tlh').value=sel.lh||1.15;$('tlhv').textContent=(sel.lh||1.15).toFixed(2)}
  if(p==='tefx')renderTextEffectsPanel();
  if(p==='tldur')tlDurInit();
  if(p==='trans')renderTransPanel();
  if(p==='export')updateExportUI();
  if(p==='files')renderFilesPanel();
  updateColorSheetLayout();
  renderFooter();
}
$('shclose').onclick=()=>{
  if(ucpEyeMode){
    exitEyedropMode(true);
    return;
  }
  if(ucpReturnPanel){
    const ret=ucpReturnPanel;
    ucpReturnPanel=null;
    openPanel(ret);
    return;
  }
  openPanel(null);
};
$('shback').onclick=()=>{
  if(ucpEyeMode){
    exitEyedropMode(false);
    return;
  }
  if(ucpReturnPanel){
    const ret=ucpReturnPanel;
    ucpReturnPanel=null;
    openPanel(ret);
    return;
  }
  if((panel==='shefx'||panel==='imgfx')&&efxCat){
    efxCat=null;
    openPanel(panel);
    return;
  }
  if(panel==='anim'&&animEdit){animEdit=false;renderAnimPanel()}
};
$('sheyedrop').onclick=()=>{
  if(!sel||!COLOR_PANELS.includes(panel))return;
  const st=getUnifiedColorState(panel);
  ucpEyeColor=st.hex||'#7c3aed';
  ucpEyeMode=true;
  const r=ac.getBoundingClientRect();
  const cx=r.left+r.width/2,cy=r.top+r.height/2;
  sampleCanvasAtClient(cx,cy);
  ucpKeepStop=true;
  try{openPanel(panel)}finally{ucpKeepStop=false}
};
$('fscroll').onclick=e=>{
  const b=e.target.closest('.fitem');if(!b)return;
  const f=b.dataset.f;
  if(f==='sc_dur'){openPanel(panel==='scdur'?null:'scdur');return}
  if(f==='sc_split'){splitScene();return}
  if(f==='sc_dup'){duplicateScene();return}
  if(f==='sc_del'){delScene();return}
  if(f==='tl_dup'){tlDuplicate();return}
  if(f==='tl_split'){tlSplit();return}
  if(f==='tl_trims'){tlTrimStart();return}
  if(f==='tl_trime'){tlTrimEnd();return}
  if(f==='tl_dur'){openPanel(panel==='tldur'?null:'tldur');return}
  if(f==='tl_del'){tlDelete();return}
  if(f==='add'){repTarget=null;$('afile').click();return}
  if(f==='addtext'){addTextLayer();return}
  if(f==='enter_group'){if(sel&&sel.kind==='group')enterGroup(sel);return}
  if(f==='ungroup'){if(sel&&sel.kind==='group')ungroupSelected();return}
  if(f==='capas'){
    const pool=activeGroup?(activeGroup.children||[]):layers;
    if(!pool.length){toast('Aún no hay capas cargadas');return}
    sideOpen=!sideOpen;renderAll();return;
  }
  if(f==='del'){
    const targets=selSet.length>1?selSet:(sel?[sel]:[]);
    if(targets.length){
      snap();
      if(activeGroup){
        activeGroup.children=(activeGroup.children||[]).filter(x=>!targets.includes(x));
      }else{
        layers=layers.filter(x=>!targets.includes(x));
      }
      const pool=activeGroup?(activeGroup.children||[]):layers;
      sel=pool[pool.length-1]||null;selSet=sel?[sel]:[];multiMode=false;
      openPanel(null);renderAll();
    }
    return;
  }
  openPanel(panel===f?null:f);
};

/* =========================================================================
   PANEL DE EFECTOS PARA FORMAS, IMÁGENES Y GIF (CAMBIOS 1 Y 2)
   ========================================================================= */
function renderEffectsPanel(containerId){
  const box=$(containerId);
  if(!box||!sel)return;
  const efx=ensureLayerEffects(sel);
  const isImage=sel.kind==='image';
  const colorPanelTarget=isImage?'imgfxcolor':'shfxcolor';

  $('shback').classList.toggle('hid',!efxCat);

  if(!efxCat){
    $('shtitle').textContent='Efectos';
    box.innerHTML=`
      <div class="efx-cat-grid">
        <button type="button" class="efx-cat-card ${efx.shadowType!=='none'?'on':''}" data-ecat="shadow">
          <div class="efx-cat-prev">
            <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#a3e635,#65a30d);box-shadow:4px 5px 10px #1e1b4b66"></div>
          </div>
          <span>Sombras</span>
        </button>
        <button type="button" class="efx-cat-card ${efx.blend!=='normal'?'on':''}" data-ecat="blend">
          <div class="efx-cat-prev">
            <div style="width:22px;height:22px;border-radius:50%;background:#7c3aedcc;transform:translateX(-5px)"></div>
            <div style="width:22px;height:22px;border-radius:50%;background:#38bdf8cc;mix-blend-mode:multiply;transform:translateX(5px);position:absolute"></div>
          </div>
          <span>Fusionar</span>
        </button>
        ${isImage?`
          <button type="button" class="efx-cat-card ${efx.tone!=='none'?'on':''}" data-ecat="tone">
            <div class="efx-cat-prev" style="background:linear-gradient(135deg,#1e3a8a 48%,#fb923c 52%)">
              <svg viewBox="0 0 24 24" style="width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2"><circle cx="12" cy="12" r="7"/><path d="M12 5v14"/></svg>
            </div>
            <span>Tonos</span>
          </button>
        `:''}
      </div>
    `;
    box.querySelectorAll('[data-ecat]').forEach(b=>b.onclick=()=>{
      efxCat=b.dataset.ecat;
      efxCustomSub='blur';
      renderEffectsPanel(containerId);
    });
    return;
  }

  if(efxCat==='shadow'){
    $('shtitle').textContent='Sombras';
    const prevCarousel=box.querySelector('.fx-grid');
    const savedScroll=prevCarousel?prevCarousel.scrollLeft:0;
    const isCustom=efx.shadowType==='custom';
    const curCol=(efx.shadowCol||'#000000').toUpperCase();

    let customHTML='';
    if(isCustom){
      let ctrlHTML='';
      if(efxCustomSub==='blur'){
        ctrlHTML=`<div class="row"><label>Desenfoque</label><input type="range" id="efx_sh_blur" min="0" max="100" value="${efx.shadowBlur||0}"><div class="valbox" id="efx_sh_blurv">${efx.shadowBlur||0}</div></div>`;
      }else if(efxCustomSub==='angle'){
        ctrlHTML=`<div class="row"><label>Ángulo</label><input type="range" id="efx_sh_ang" min="-180" max="180" value="${efx.shadowAngle||0}"><div class="valbox" id="efx_sh_angv">${efx.shadowAngle||0}°</div></div>`;
      }else if(efxCustomSub==='dist'){
        ctrlHTML=`<div class="row"><label>Distancia</label><input type="range" id="efx_sh_dist" min="0" max="80" value="${efx.shadowDist||0}"><div class="valbox" id="efx_sh_distv">${efx.shadowDist||0}</div></div>`;
      }
      customHTML=`
        ${ctrlHTML}
        <div class="efx-sub-tabs">
          <button type="button" id="efx_sub_col">
            <span class="eico"><span style="width:20px;height:20px;border-radius:50%;border:1.5px solid #cbd5e1;background:${curCol}"></span></span>
            <span>Color</span>
          </button>
          <button type="button" class="${efxCustomSub==='blur'?'on':''}" data-scsub="blur">
            <span class="eico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 2"/></svg></span>
            <span>Desenfoque</span>
          </button>
          <button type="button" class="${efxCustomSub==='angle'?'on':''}" data-scsub="angle">
            <span class="eico"><svg viewBox="0 0 24 24"><path d="M4 19h16"/><path d="M4 19 16 7"/><path d="M10 19a6 6 0 0 0-1.8-4.2"/></svg></span>
            <span>Ángulo</span>
          </button>
          <button type="button" class="${efxCustomSub==='dist'?'on':''}" data-scsub="dist">
            <span class="eico"><svg viewBox="0 0 24 24"><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="8" x2="4" y2="16"/><line x1="20" y1="8" x2="20" y2="16"/></svg></span>
            <span>Distancia</span>
          </button>
        </div>
      `;
    }

    box.innerHTML=`
      <div class="fx-grid" id="efx_sh_carousel">
        ${SHADOW_TYPES.map(([id,lbl,preset])=>{
          const isOn=efx.shadowType===id;
          let iconHTML='';
          if(id==='none')iconHTML=`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="6" y1="18" x2="18" y2="6"/></svg>`;
          else if(id==='custom')iconHTML=`<svg viewBox="0 0 24 24"><line x1="4" y1="8" x2="20" y2="8"/><circle cx="9" cy="8" r="2.2"/><line x1="4" y1="16" x2="20" y2="16"/><circle cx="15" cy="16" r="2.2"/></svg>`;
          else{
            const shCss=id==='glow'?'0 0 8px #eab308':id==='halo'?'0 0 6px #7c3aed':id==='lifted'?'0 6px 6px #1e1b4b66':id==='blurry'?'2px 3px 9px #1e1b4b77':'3px 3px 3px #1e1b4b55';
            iconHTML=`<span style="width:20px;height:20px;border-radius:6px;background:#a78bfa;box-shadow:${shCss};display:block"></span>`;
          }
          return`<button type="button" class="fx-card ${isOn?'on':''}" data-shid="${id}">
            <span class="fx-ico">${iconHTML}</span>
            <span style="white-space:normal;line-height:1.1;text-align:center">${lbl}</span>
          </button>`;
        }).join('')}
      </div>
      ${customHTML}
    `;

    const newCarousel=$('efx_sh_carousel');
    if(newCarousel&&savedScroll>0)newCarousel.scrollLeft=savedScroll;

    box.querySelectorAll('[data-shid]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.shid;
      const keepScroll=$('efx_sh_carousel')?$('efx_sh_carousel').scrollLeft:0;
      snap();
      efx.shadowType=id;
      if(id==='none'){
        sel.shShadow=0;
      }else if(id!=='custom'){
        const found=SHADOW_TYPES.find(x=>x[0]===id);
        if(found){
          const p=found[2];
          efx.shadowBlur=p.blur;
          efx.shadowDist=p.dist;
          efx.shadowAngle=p.angle;
          efx.shadowAlpha=p.alpha;
          efx.shadowCol=p.col;
        }
      }
      renderEffectsPanel(containerId);
      if($('efx_sh_carousel'))$('efx_sh_carousel').scrollLeft=keepScroll;
    });

    box.querySelectorAll('[data-scsub]').forEach(b=>b.onclick=()=>{
      efxCustomSub=b.dataset.scsub;
      renderEffectsPanel(containerId);
    });

    if($('efx_sub_col'))$('efx_sub_col').onclick=()=>openPanel(colorPanelTarget);
    if($('efx_sh_blur')){
      $('efx_sh_blur').onpointerdown=()=>snap();
      $('efx_sh_blur').oninput=e=>{efx.shadowBlur=+e.target.value;$('efx_sh_blurv').textContent=efx.shadowBlur};
    }
    if($('efx_sh_ang')){
      $('efx_sh_ang').onpointerdown=()=>snap();
      $('efx_sh_ang').oninput=e=>{efx.shadowAngle=+e.target.value;$('efx_sh_angv').textContent=efx.shadowAngle+'°'};
    }
    if($('efx_sh_dist')){
      $('efx_sh_dist').onpointerdown=()=>snap();
      $('efx_sh_dist').oninput=e=>{efx.shadowDist=+e.target.value;$('efx_sh_distv').textContent=efx.shadowDist};
    }
    return;
  }

  if(efxCat==='blend'){
    $('shtitle').textContent='Fusionar';
    box.innerHTML=`
      <div class="efx-cat-grid">
        ${BLEND_MODES.map(([id,lbl])=>{
          const isOn=(efx.blend||'normal')===id;
          const prevBg=id==='multiply'
            ?'background:linear-gradient(135deg,#312e81,#1d4ed8)'
            :id==='screen'
              ?'background:linear-gradient(135deg,#e0e7ff,#bae6fd)'
              :'background:linear-gradient(135deg,#7c3aed,#38bdf8)';
          return`<button type="button" class="efx-cat-card ${isOn?'on':''}" data-blid="${id}">
            <div class="efx-cat-prev" style="${prevBg}">
              <svg viewBox="0 0 24 24" style="width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2"><circle cx="12" cy="10" r="5"/><path d="M7 19c1.5-2.5 8.5-2.5 10 0"/></svg>
            </div>
            <span>${lbl}</span>
          </button>`;
        }).join('')}
      </div>
    `;
    box.querySelectorAll('[data-blid]').forEach(b=>b.onclick=()=>{
      snap();
      efx.blend=b.dataset.blid;
      renderEffectsPanel(containerId);
    });
    return;
  }

  if(efxCat==='tone'&&isImage){
    $('shtitle').textContent='Tonos';
    const prevCarousel=box.querySelector('.fx-grid');
    const savedScroll=prevCarousel?prevCarousel.scrollLeft:0;
    const isCustomTone=efx.tone==='custom';

    let customToneHTML='';
    if(isCustomTone){
      const shCol=(efx.toneSh||'#1e3a8a').toUpperCase();
      const hiCol=(efx.toneHi||'#34d399').toUpperCase();
      customToneHTML=`
        <div class="tone-pair-bar">
          <button type="button" class="tone-pair-btn ${efxToneTarget==='shadow'?'on':''}" id="tone_pick_sh">
            <span class="tone-pair-swatch" style="background:${shCol}"></span>
            <span>Sombras</span>
          </button>
          <button type="button" class="tone-swap-btn" id="tone_swap" title="Intercambiar colores">⇄</button>
          <button type="button" class="tone-pair-btn ${efxToneTarget==='highlight'?'on':''}" id="tone_pick_hi">
            <span class="tone-pair-swatch" style="background:${hiCol}"></span>
            <span>Iluminación</span>
          </button>
        </div>
      `;
    }

    box.innerHTML=`
      ${customToneHTML}
      <div class="fx-grid" id="efx_tone_carousel">
        ${TONE_PRESETS.map(([id,lbl,cfg])=>{
          const isOn=(efx.tone||'none')===id;
          let iconHTML='';
          if(id==='none'){
            iconHTML=`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="6" y1="18" x2="18" y2="6"/></svg>`;
          }else if(id==='custom'){
            iconHTML=`<svg viewBox="0 0 24 24"><line x1="4" y1="8" x2="20" y2="8"/><circle cx="9" cy="8" r="2.2"/><line x1="4" y1="16" x2="20" y2="16"/><circle cx="15" cy="16" r="2.2"/></svg>`;
          }else{
            iconHTML=`<span style="width:24px;height:24px;border-radius:7px;background:linear-gradient(135deg,${cfg.sh},${cfg.hi});display:block;border:1px solid #cbd5e1"></span>`;
          }
          return`<button type="button" class="fx-card ${isOn?'on':''}" data-tnid="${id}">
            <span class="fx-ico">${iconHTML}</span>
            <span style="white-space:normal;line-height:1.1;text-align:center">${lbl}</span>
          </button>`;
        }).join('')}
      </div>
    `;

    const newCarousel=$('efx_tone_carousel');
    if(newCarousel&&savedScroll>0)newCarousel.scrollLeft=savedScroll;

    box.querySelectorAll('[data-tnid]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.tnid;
      const keepScroll=$('efx_tone_carousel')?$('efx_tone_carousel').scrollLeft:0;
      snap();
      efx.tone=id;
      if(id!=='none'&&id!=='custom'){
        const found=TONE_PRESETS.find(x=>x[0]===id);
        if(found&&found[2]){
          efx.toneSh=found[2].sh;
          efx.toneHi=found[2].hi;
          efx.toneMix=found[2].mix;
        }
      }else if(id==='custom'){
        efx.toneMix=1;
      }
      renderEffectsPanel(containerId);
      if($('efx_tone_carousel'))$('efx_tone_carousel').scrollLeft=keepScroll;
    });

    if($('tone_pick_sh'))$('tone_pick_sh').onclick=()=>{
      efxToneTarget='shadow';
      openPanel('imgfxcolor');
    };
    if($('tone_pick_hi'))$('tone_pick_hi').onclick=()=>{
      efxToneTarget='highlight';
      openPanel('imgfxcolor');
    };
    if($('tone_swap'))$('tone_swap').onclick=()=>{
      snap();
      const tmp=efx.toneSh;
      efx.toneSh=efx.toneHi;
      efx.toneHi=tmp;
      renderEffectsPanel(containerId);
    };
  }
}

/* =========================================================================
   SELECTOR UNIFICADO DE COLORES
   ========================================================================= */
const UNIFIED_SWATCHES=[
  'transparent','#000000','#374151','#6b7280','#9ca3af','#ffffff','#ef4444',
  '#f97316','#eab308','#84cc16','#22c55e','#14b8a6','#06b6d4','#3b82f6',
  '#6366f1','#7c3aed','#a855f7','#d946ef','#ec4899','#f43f5e','#fde047',
  '#fdba74','#86efac','#93c5fd','#c4b5fd','#f9a8d4','#78350f','#1e1b4b'
];

function buildGradientTrackCSS(cfg){
  const sorted=[...cfg.stops].sort((a,b)=>a.pos-b.pos);
  const str=sorted.map(s=>`${s.col} ${Math.round(s.pos*100)}%`).join(', ');
  return `linear-gradient(to right, ${str})`;
}

function collectInUseColors(){
  const used=[];
  const add=c=>{
    if(!c||c==='transparent')return;
    const norm=c.toLowerCase();
    if(!used.includes(norm))used.push(norm);
  };
  const walk=list=>{
    (list||[]).forEach(L=>{
      if(L.kind==='group')walk(L.children);
      else{
        add(L.col);
        add(L.bcol);
        add(L.shShadowCol);
        if(L.efx){
          add(L.efx.shadowCol);
          add(L.efx.toneSh);
          add(L.efx.toneHi);
        }
        if(L.gradCfg&&Array.isArray(L.gradCfg.stops))L.gradCfg.stops.forEach(s=>add(s.col));
        if(L.tefxCfg)Object.values(L.tefxCfg).forEach(cfg=>add(cfg&&cfg.col));
      }
    });
  };
  walk(layers);
  if(aBg)add(rgb2(aBgRGB));
  return used;
}

function sampleCanvasAtClient(clientX,clientY){
  const r=ac.getBoundingClientRect();
  if(!r.width||!r.height)return;
  const cx=clamp(clientX,r.left,r.right-0.01);
  const cy=clamp(clientY,r.top,r.bottom-0.01);
  const ix=clamp(Math.floor((cx-r.left)/r.width*W),0,W-1);
  const iy=clamp(Math.floor((cy-r.top)/r.height*H),0,H-1);
  const p=sx.getImageData(ix,iy,1,1).data;
  const hex=p[3]===0?'#ffffff':rgb2([p[0],p[1],p[2]]);
  ucpEyeColor=hex;
  const loupe=$('eyeloupe');
  loupe.style.left=cx+'px';
  loupe.style.top=cy+'px';
  $('eyeloupering').style.borderColor=hex;
  const prev=$('ucp_eye_prev');
  if(prev)prev.style.background=hex;
  const txt=$('ucp_eye_hex');
  if(txt)txt.textContent=hex.toUpperCase();
}

function getUnifiedColorState(context){
  if(!sel)return{raw:'#7c3aed',hex:'#7c3aed',alpha:1,supportsGradient:false,isGrad:false,mode:'sol'};
  if(context==='shcolor'){
    const isGrad=!!sel.gradCfg;
    if(isGrad&&activeGradStopIdx>=sel.gradCfg.stops.length)activeGradStopIdx=0;
    const raw=isGrad?sel.gradCfg.stops[activeGradStopIdx].col:(sel.col||'#e5e7eb');
    const hex=raw==='transparent'?'#7c3aed':raw;
    const alpha=sel.fillAlpha!==undefined?sel.fillAlpha:1;
    const mode=isGrad?(sel.gradCfg.type==='radial'?'rad':'lin'):'sol';
    return{raw,hex,alpha,supportsGradient:true,isGrad,mode};
  }
  if(context==='shbcol'){
    const raw=sel.bcol||'#1e1b4b';
    const hex=raw==='transparent'?'#1e1b4b':raw;
    const alpha=sel.borderAlpha!==undefined?sel.borderAlpha:1;
    return{raw,hex,alpha,supportsGradient:false,isGrad:false,mode:'sol'};
  }
  if(context==='shfxcolor'){
    const efx=ensureLayerEffects(sel);
    const raw=efx.shadowCol||'#000000';
    const hex=raw==='transparent'?'#000000':raw;
    const alpha=efx.shadowAlpha!==undefined?efx.shadowAlpha:0.5;
    return{raw,hex,alpha,supportsGradient:false,isGrad:false,mode:'sol'};
  }
  if(context==='imgfxcolor'){
    const efx=ensureLayerEffects(sel);
    if(efxCat==='tone'){
      const raw=efxToneTarget==='highlight'?(efx.toneHi||'#34d399'):(efx.toneSh||'#1e3a8a');
      return{raw,hex:raw,alpha:1,supportsGradient:false,isGrad:false,mode:'sol'};
    }
    const raw=efx.shadowCol||'#000000';
    const hex=raw==='transparent'?'#000000':raw;
    const alpha=efx.shadowAlpha!==undefined?efx.shadowAlpha:0.5;
    return{raw,hex,alpha,supportsGradient:false,isGrad:false,mode:'sol'};
  }
  if(context==='tcolor'){
    const isGrad=!!sel.gradCfg;
    if(isGrad&&activeGradStopIdx>=sel.gradCfg.stops.length)activeGradStopIdx=0;
    const raw=isGrad?sel.gradCfg.stops[activeGradStopIdx].col:(sel.col||'#1e1b4b');
    const hex=raw==='transparent'?'#1e1b4b':raw;
    const alpha=sel.fillAlpha!==undefined?sel.fillAlpha:1;
    const mode=isGrad?(sel.gradCfg.type==='radial'?'rad':'lin'):'sol';
    return{raw,hex,alpha,supportsGradient:true,isGrad,mode};
  }
  if(context==='tefxcolor'){
    ensureTextEffects(sel);
    const cfg=sel.tefxCfg[tefxActive]||(sel.tefxCfg[tefxActive]={amt:50,col:'#7c3aed',alpha:1});
    const raw=cfg.col||'#7c3aed';
    const hex=raw==='transparent'?'#7c3aed':raw;
    const alpha=cfg.alpha!==undefined?cfg.alpha:1;
    return{raw,hex,alpha,supportsGradient:false,isGrad:false,mode:'sol'};
  }
  return{raw:'#7c3aed',hex:'#7c3aed',alpha:1,supportsGradient:false,isGrad:false,mode:'sol'};
}

function applyUnifiedColorValue(context,val){
  if(!sel)return;
  if(context==='shcolor'){
    if(val==='transparent'){
      delete sel.gradCfg;
      sel.col='transparent';
    }else if(sel.gradCfg){
      sel.gradCfg.stops[activeGradStopIdx].col=val;
      if(activeGradStopIdx===0)sel.col=val;
    }else{
      sel.col=val;
    }
  }else if(context==='shbcol'){
    sel.bcol=val;
    if(val!=='transparent'&&(sel.bwidth||0)===0)sel.bwidth=4;
  }else if(context==='shfxcolor'){
    const efx=ensureLayerEffects(sel);
    if(val!=='transparent'){
      efx.shadowCol=val;
      sel.shShadowCol=val;
    }
  }else if(context==='imgfxcolor'){
    const efx=ensureLayerEffects(sel);
    if(val!=='transparent'){
      if(efxCat==='tone'){
        if(efxToneTarget==='highlight')efx.toneHi=val;
        else efx.toneSh=val;
      }else{
        efx.shadowCol=val;
      }
    }
  }else if(context==='tcolor'){
    if(val==='transparent'){
      delete sel.gradCfg;
      sel.col='transparent';
    }else if(sel.gradCfg){
      sel.gradCfg.stops[activeGradStopIdx].col=val;
      if(activeGradStopIdx===0)sel.col=val;
    }else{
      sel.col=val;
    }
  }else if(context==='tefxcolor'){
    ensureTextEffects(sel);
    const cfg=sel.tefxCfg[tefxActive]||(sel.tefxCfg[tefxActive]={amt:50,col:'#7c3aed',alpha:1});
    if(val!=='transparent')cfg.col=val;
  }
  renderFooter();
}

function applyUnifiedAlphaValue(context,alpha){
  if(!sel)return;
  if(context==='shcolor'||context==='tcolor'){
    sel.fillAlpha=alpha;
  }else if(context==='shbcol'){
    sel.borderAlpha=alpha;
  }else if(context==='shfxcolor'){
    const efx=ensureLayerEffects(sel);
    efx.shadowAlpha=alpha;
    sel.shShadowAlpha=alpha;
  }else if(context==='imgfxcolor'){
    const efx=ensureLayerEffects(sel);
    if(efxCat!=='tone')efx.shadowAlpha=alpha;
  }else if(context==='tefxcolor'){
    ensureTextEffects(sel);
    const cfg=sel.tefxCfg[tefxActive]||(sel.tefxCfg[tefxActive]={amt:50,col:'#7c3aed',alpha:1});
    cfg.alpha=alpha;
  }
}

function renderUnifiedColorPanel(context,containerId){
  const box=$(containerId);
  if(!box||!sel)return;

  if(ucpEyeMode){
    $('eyeloupe').classList.add('on');
    box.innerHTML=`
      <div class="ucp-eyedrop-view">
        <div class="ucp-eyedrop-preview" id="ucp_eye_prev" style="background:${ucpEyeColor}"></div>
        <div style="font-weight:800;color:#1e1b4b;margin-bottom:4px" id="ucp_eye_hex">${ucpEyeColor.toUpperCase()}</div>
        <div>Arrastra el círculo en el lienzo al color que quieras usar. Selecciona la marca de verificación para elegir el color.</div>
      </div>
    `;
    updateColorSheetLayout();
    return;
  }else{
    $('eyeloupe').classList.remove('on');
  }

  const st=getUnifiedColorState(context);
  if(st.hex.toLowerCase()!==ucpLastHex.toLowerCase()){
    ucpHsv=hexToHsv(st.hex);
    ucpLastHex=st.hex;
  }

  const inUse=collectInUseColors();
  const allowNone=(context==='shcolor'||context==='shbcol'||context==='tcolor');
  const swatches=allowNone?UNIFIED_SWATCHES:UNIFIED_SWATCHES.filter(c=>c!=='transparent');

  let bodyHTML='';
  if(ucpTab==='muestras'){
    bodyHTML=`
      <div class="ucp-scroll">
        ${inUse.length?`
          <div class="ucp-sec-head">
            <span>En uso</span>
            <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
          <div class="ucp-inuse-row">
            ${inUse.map(c=>`
              <div class="ucp-sw-lg ${st.raw.toLowerCase()===c?'on':''}" data-sw="${c}" style="background:${c}"></div>
            `).join('')}
          </div>
        `:''}
        <div class="ucp-sec-head"><span>Por defecto</span></div>
        <div class="ucp-grid">
          ${swatches.map(c=>`
            <div class="ucp-sw ${c==='transparent'?'none':''} ${st.raw.toLowerCase()===c?'on':''}" data-sw="${c}" style="${c!=='transparent'?'background:'+c:''}"></div>
          `).join('')}
        </div>
      </div>
    `;
  }else{
    const modeLabel=st.mode==='lin'?'Degradado lineal':st.mode==='rad'?'Degradado radial':'Relleno sólido';
    let gradControls='';
    if(st.isGrad&&sel.gradCfg){
      const s0=sel.gradCfg.stops[0],s1=sel.gradCfg.stops[1];
      gradControls=`
        <div class="grad-editor-box">
          <div class="grad-stops-btns">
            <button type="button" class="gstop-btn ${activeGradStopIdx===0?'on':''}" id="ugstop_0">
              <span class="gstop-dot" id="ugdot_0" style="background:${s0.col}"></span>
              <span>Color 1</span>
            </button>
            <button type="button" class="gstop-btn ${activeGradStopIdx===1?'on':''}" id="ugstop_1">
              <span class="gstop-dot" id="ugdot_1" style="background:${s1.col}"></span>
              <span>Color 2</span>
            </button>
          </div>
          <div class="grad-bar-wrap" id="ugrad_bar">
            <div class="grad-bar-track" id="ugrad_track" style="background:${buildGradientTrackCSS(sel.gradCfg)}">
              <div class="grad-thumb ${activeGradStopIdx===0?'on':''}" id="ugthumb_0" data-sidx="0" style="left:${s0.pos*100}%;background:${s0.col}"></div>
              <div class="grad-thumb ${activeGradStopIdx===1?'on':''}" id="ugthumb_1" data-sidx="1" style="left:${s1.pos*100}%;background:${s1.col}"></div>
            </div>
          </div>
          <div class="grad-pos-lbl">
            <span id="ugpos_0">Primario: ${Math.round(s0.pos*100)}%</span>
            <span id="ugpos_1">Secundario: ${Math.round(s1.pos*100)}%</span>
          </div>
        </div>
      `;
    }

    const pureHueHex=hslToHex(ucpHsv.h,100,50);
    const alphaPct=Math.round(st.alpha*100);

    bodyHTML=`
      <div class="ucp-scroll">
        ${st.supportsGradient?`
          <div class="ucp-mode-bar">
            <button type="button" class="ucp-micon ${st.mode==='sol'?'on':''}" id="umode_sol" title="Relleno sólido">
              <span style="background:${st.hex}"></span>
            </button>
            <button type="button" class="ucp-micon ${st.mode==='lin'?'on':''}" id="umode_lin" title="Degradado lineal">
              <span style="background:linear-gradient(135deg,${st.hex},#e5e7eb)"></span>
            </button>
            <button type="button" class="ucp-micon ${st.mode==='rad'?'on':''}" id="umode_rad" title="Degradado radial">
              <span style="background:radial-gradient(circle,${st.hex},#e5e7eb)"></span>
            </button>
            <span class="ucp-mode-lbl">${modeLabel}</span>
          </div>
          ${gradControls}
        `:`
          <div class="ucp-mode-bar">
            <button type="button" class="ucp-micon on" style="cursor:default">
              <span style="background:${st.hex}"></span>
            </button>
            <span class="ucp-mode-lbl">Relleno sólido</span>
          </div>
        `}
        <input type="range" class="hue-slider" id="ucp_hue" min="0" max="360" value="${ucpHsv.h}">
        <div class="ucp-sv-box" id="ucp_sv" style="background:${pureHueHex}">
          <div class="ucp-sv-white"></div>
          <div class="ucp-sv-black"></div>
          <div class="ucp-sv-thumb" id="ucp_sv_thumb" style="left:${ucpHsv.s}%;top:${100-ucpHsv.v}%;background:${st.hex}"></div>
        </div>
        <div class="ucp-alpha-row">
          <input type="range" class="alpha-slider" id="ucp_alpha" min="0" max="100" value="${alphaPct}" style="background:linear-gradient(to right,transparent,${st.hex}),conic-gradient(#e5e7eb 25%,#fff 0 50%,#e5e7eb 0 75%,#fff 0) 0 0/10px 10px">
          <div class="ucp-alpha-pct" id="ucp_alpha_pct">${alphaPct} %</div>
          <input type="text" class="hex ucp-hex-mini" id="ucp_hex" value="${st.hex.toUpperCase()}" maxlength="7">
        </div>
      </div>
    `;
  }

  box.innerHTML=`
    ${bodyHTML}
    <div class="ucp-footer-tabs">
      <button type="button" class="ucp-ftab ${ucpTab==='muestras'?'on':''}" id="ucp_tab_m">Muestras</button>
      <button type="button" class="ucp-ftab ${ucpTab==='medida'?'on':''}" id="ucp_tab_c">A medida</button>
    </div>
  `;

  const q=s=>box.querySelector(s);

  q('#ucp_tab_m').onclick=()=>{ucpTab='muestras';renderUnifiedColorPanel(context,containerId)};
  q('#ucp_tab_c').onclick=()=>{ucpTab='medida';renderUnifiedColorPanel(context,containerId)};

  box.querySelectorAll('[data-sw]').forEach(el=>el.onclick=()=>{
    snap();
    const chosen=el.dataset.sw;
    if(chosen!=='transparent'){
      ucpLastHex=chosen;
      ucpHsv=hexToHsv(chosen);
    }
    applyUnifiedColorValue(context,chosen);
    renderUnifiedColorPanel(context,containerId);
  });

  if(ucpTab==='medida'){
    const syncCustomUI=newHex=>{
      ucpLastHex=newHex;
      applyUnifiedColorValue(context,newHex);
      const sv=q('#ucp_sv'),th=q('#ucp_sv_thumb'),hx=q('#ucp_hex'),al=q('#ucp_alpha');
      if(sv)sv.style.background=hslToHex(ucpHsv.h,100,50);
      if(th){
        th.style.left=ucpHsv.s+'%';
        th.style.top=(100-ucpHsv.v)+'%';
        th.style.background=newHex;
      }
      if(hx)hx.value=newHex.toUpperCase();
      if(al){
        al.style.background=`linear-gradient(to right,transparent,${newHex}),conic-gradient(#e5e7eb 25%,#fff 0 50%,#e5e7eb 0 75%,#fff 0) 0 0/10px 10px`;
      }
      if(st.isGrad&&sel.gradCfg){
        const track=q('#ugrad_track');
        if(track)track.style.background=buildGradientTrackCSS(sel.gradCfg);
        [0,1].forEach(idx=>{
          const stop=sel.gradCfg.stops[idx];
          const dot=q(`#ugdot_${idx}`),gth=q(`#ugthumb_${idx}`);
          if(dot)dot.style.background=stop.col;
          if(gth){gth.style.background=stop.col;gth.style.left=(stop.pos*100)+'%'}
        });
      }
    };

    const hueIn=q('#ucp_hue');
    if(hueIn){
      hueIn.onpointerdown=()=>snap();
      hueIn.oninput=e=>{
        ucpHsv.h=+e.target.value;
        syncCustomUI(hsvToHex(ucpHsv.h,ucpHsv.s,ucpHsv.v));
      };
    }

    const svBox=q('#ucp_sv');
    if(svBox){
      let svDrag=false;
      const pickSV=clientXAndY=>{
        const r=svBox.getBoundingClientRect();
        const s=Math.round(clamp((clientXAndY[0]-r.left)/Math.max(1,r.width),0,1)*100);
        const v=Math.round(clamp(1-(clientXAndY[1]-r.top)/Math.max(1,r.height),0,1)*100);
        ucpHsv.s=s;ucpHsv.v=v;
        syncCustomUI(hsvToHex(ucpHsv.h,s,v));
      };
      svBox.onpointerdown=e=>{
        snap();svDrag=true;
        svBox.setPointerCapture(e.pointerId);
        pickSV([e.clientX,e.clientY]);
      };
      svBox.onpointermove=e=>{if(svDrag)pickSV([e.clientX,e.clientY])};
      svBox.onpointerup=()=>{svDrag=false};
      svBox.onpointercancel=()=>{svDrag=false};
    }

    const alpIn=q('#ucp_alpha');
    if(alpIn){
      alpIn.onpointerdown=()=>snap();
      alpIn.oninput=e=>{
        const pct=+e.target.value;
        applyUnifiedAlphaValue(context,pct/100);
        const lbl=q('#ucp_alpha_pct');
        if(lbl)lbl.textContent=pct+' %';
      };
    }

    const hexIn=q('#ucp_hex');
    if(hexIn){
      hexIn.oninput=e=>{
        const c=hex2(e.target.value);
        if(c){
          snap();
          const rgb=rgb2(c);
          ucpHsv=hexToHsv(rgb);
          syncCustomUI(rgb);
        }
      };
    }

    if(q('#umode_sol'))q('#umode_sol').onclick=()=>{
      snap();delete sel.gradCfg;
      if(sel.col==='transparent')sel.col='#7c3aed';
      renderUnifiedColorPanel(context,containerId);renderFooter();
    };
    if(q('#umode_lin'))q('#umode_lin').onclick=()=>{
      snap();
      if(sel.gradCfg)sel.gradCfg.type='linear';
      else{
        const base=(sel.col&&sel.col!=='transparent')?sel.col:'#7c3aed';
        sel.gradCfg={type:'linear',stops:[{pos:0,col:base},{pos:1,col:'#2563eb'}]};
        activeGradStopIdx=0;
      }
      renderUnifiedColorPanel(context,containerId);renderFooter();
    };
    if(q('#umode_rad'))q('#umode_rad').onclick=()=>{
      snap();
      if(sel.gradCfg)sel.gradCfg.type='radial';
      else{
        const base=(sel.col&&sel.col!=='transparent')?sel.col:'#7c3aed';
        sel.gradCfg={type:'radial',stops:[{pos:0,col:base},{pos:1,col:'#1e1b4b'}]};
        activeGradStopIdx=0;
      }
      renderUnifiedColorPanel(context,containerId);renderFooter();
    };

    [0,1].forEach(idx=>{
      const btn=q(`#ugstop_${idx}`);
      if(btn)btn.onclick=()=>{activeGradStopIdx=idx;renderUnifiedColorPanel(context,containerId)};
    });

    const gradBar=q('#ugrad_bar');
    if(gradBar&&st.isGrad&&sel.gradCfg){
      let draggingStop=-1;
      const setPos=clientX=>{
        const track=q('#ugrad_track');
        if(!track||draggingStop<0)return;
        const r=track.getBoundingClientRect();
        const pos=clamp((clientX-r.left)/Math.max(1,r.width),0,1);
        sel.gradCfg.stops[draggingStop].pos=Math.round(pos*100)/100;
        track.style.background=buildGradientTrackCSS(sel.gradCfg);
        [0,1].forEach(i=>{
          const stp=sel.gradCfg.stops[i];
          const th=q(`#ugthumb_${i}`),pt=q(`#ugpos_${i}`);
          if(th)th.style.left=(stp.pos*100)+'%';
          if(pt)pt.textContent=`${i===0?'Primario':'Secundario'}: ${Math.round(stp.pos*100)}%`;
        });
      };
      gradBar.onpointerdown=e=>{
        const thumb=e.target.closest('.grad-thumb');
        if(thumb)draggingStop=+thumb.dataset.sidx;
        else{
          const track=q('#ugrad_track');
          const r=track.getBoundingClientRect();
          const clickPos=clamp((e.clientX-r.left)/Math.max(1,r.width),0,1);
          draggingStop=Math.abs(clickPos-sel.gradCfg.stops[0].pos)<=Math.abs(clickPos-sel.gradCfg.stops[1].pos)?0:1;
        }
        if(activeGradStopIdx!==draggingStop){
          activeGradStopIdx=draggingStop;
          renderUnifiedColorPanel(context,containerId);
          return;
        }
        snap();
        gradBar.setPointerCapture(e.pointerId);
        setPos(e.clientX);
      };
      gradBar.onpointermove=e=>{if(draggingStop>=0)setPos(e.clientX)};
      gradBar.onpointerup=()=>{draggingStop=-1};
      gradBar.onpointercancel=()=>{draggingStop=-1};
    }
  }

  updateColorSheetLayout();
}

$('shbstylechips').onclick=e=>{
  const b=e.target.closest('[data-bs]');if(!b||!sel)return;
  snap();sel.bstyle=b.dataset.bs;
  if(sel.bstyle!=='none'&&(sel.bwidth||0)===0)sel.bwidth=4;
  $('shbstylechips').querySelectorAll('[data-bs]').forEach(x=>x.classList.toggle('on',x===b));
};
$('shbwrng').onpointerdown=()=>snap();
$('shbwrng').oninput=e=>{if(!sel)return;sel.bwidth=+e.target.value;$('shbwval').textContent=sel.bwidth};

/* Agrupar en un solo grupo plano (sin grupos anidados) y nombrar Grupo 1, Grupo 2... */
function getNextGroupName(){
  let n=1;
  const used=new Set(layers.filter(l=>l.kind==='group').map(l=>l.name));
  while(used.has(`Grupo ${n}`))n++;
  return `Grupo ${n}`;
}

function flattenGroupItems(list,bakeOp=true){
  const out=[];
  list.forEach(item=>{
    if(item.kind==='group'&&Array.isArray(item.children)){
      const rad=(item.rot||0)*Math.PI/180;
      const cos=Math.cos(rad),sin=Math.sin(rad);
      const gsc=(item.sc||100)/100;
      item.children.forEach(ch=>{
        const c=cloneLayer(ch);
        const lx=c.x*gsc,ly=c.y*gsc;
        c.x=item.x+(lx*cos-ly*sin);
        c.y=item.y+(lx*sin+ly*cos);
        c.sc=Math.max(5,Math.round((c.sc||100)*gsc));
        c.rot=((c.rot||0)+(item.rot||0)+540)%360-180;
        if(bakeOp)c.op=Math.round(((c.op!==undefined?c.op:100)*(item.op!==undefined?item.op:100))/100);
        out.push(c);
      });
    }else{
      out.push(cloneLayer(item));
    }
  });
  return out;
}

/* AJUSTE 3: Mantener el orden de profundidad (z-index) original al agrupar objetos */
function groupSelectedLayers(){
  if(activeGroup){
    toast('Sal del grupo actual para agrupar elementos del lienzo');
    return;
  }
  const orderedList=layers.filter(L=>selSet.includes(L)&&L&&L.vis&&!L.locked);
  if(orderedList.length<2){toast('Selecciona al menos 2 objetos para agrupar');return}
  snap();
  const topInsertIdx=Math.max(...orderedList.map(L=>layers.indexOf(L)));
  const flatItems=flattenGroupItems(orderedList);
  const mb=getMultiBounds(flatItems);
  const existingGroup=orderedList.find(L=>L.kind==='group');
  const grpName=existingGroup?existingGroup.name:getNextGroupName();
  const stMin=Math.min(...flatItems.map(x=>x.st||0));
  const enMax=Math.max(...flatItems.map(x=>x.en||T));
  const grp={
    kind:'group',name:grpName,
    x:mb.cx,y:mb.cy,w:mb.w,h:mb.h,sc:100,rot:0,op:100,locked:false,vis:true,st:stMin,en:enMax,
    inT:existingGroup?(existingGroup.inT||'none'):'none',
    inD:existingGroup?(existingGroup.inD||.6):.6,
    inE:existingGroup?(existingGroup.inE||'out'):'out',
    lpT:existingGroup?(existingGroup.lpT||'none'):'none',
    lpS:existingGroup?(existingGroup.lpS||1):1,
    lpI:existingGroup?(existingGroup.lpI||50):50,
    outT:existingGroup?(existingGroup.outT||'none'):'none',
    outD:existingGroup?(existingGroup.outD||.6):.6,
    outE:existingGroup?(existingGroup.outE||'out'):'out',
    children:flatItems.map(L=>{
      const c=cloneLayer(L);
      c.x-=mb.cx;c.y-=mb.cy;
      return c;
    })
  };
  const removedBeforeTop=layers.slice(0,topInsertIdx+1).filter(L=>orderedList.includes(L)).length;
  layers=layers.filter(L=>!orderedList.includes(L));
  const targetIdx=clamp(topInsertIdx+1-removedBeforeTop,0,layers.length);
  layers.splice(targetIdx,0,grp);
  sel=grp;selSet=[grp];multiMode=false;
  toast(`${grpName} listo`);
  renderAll();
}

function ungroupSelected(){
  if(!sel||sel.kind!=='group')return;
  snap();
  const grp=sel;
  const children=flattenGroupItems([grp],false);
  const idx=layers.indexOf(grp);
  layers.splice(idx,1,...children);
  sel=children[children.length-1]||null;
  selSet=children;
  toast('Grupo desagrupado');
  renderAll();
}

function enterGroup(grpLayer){
  if(!grpLayer||grpLayer.kind!=='group')return;
  activeGroup=grpLayer;
  sel=grpLayer.children[0]||null;
  selSet=sel?[sel]:[];
  multiMode=false;
  toast(`Entraste a ${grpLayer.name}`);
  renderAll();
}

function getWorldCenter(L){
  if(activeGroup&&Array.isArray(activeGroup.children)&&activeGroup.children.includes(L)){
    return[activeGroup.x+L.x,activeGroup.y+L.y];
  }
  return[L.x,L.y];
}

function getLayerBox(L){
  const g=geo(L);
  const xs=g.pts.map(p=>p[0]),ys=g.pts.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  return{L,minX,maxX,minY,maxY,w:maxX-minX,h:maxY-minY,cx:(minX+maxX)/2,cy:(minY+maxY)/2};
}
function getMultiBounds(list=selSet){
  const active=list.filter(L=>L&&L.vis);
  if(!active.length)return null;
  const boxes=active.map(getLayerBox);
  const minX=Math.min(...boxes.map(b=>b.minX));
  const maxX=Math.max(...boxes.map(b=>b.maxX));
  const minY=Math.min(...boxes.map(b=>b.minY));
  const maxY=Math.max(...boxes.map(b=>b.maxY));
  return{minX,maxX,minY,maxY,w:maxX-minX,h:maxY-minY,cx:(minX+maxX)/2,cy:(minY+maxY)/2,boxes};
}
function updateMultiBar(){
  const bar=$('multibar');
  if(activeGroup){
    bar.classList.add('on');
    $('multicnt').textContent=`Dentro de ${activeGroup.name}`;
    $('multidone').textContent='Salir';
    return;
  }
  $('multidone').textContent='Listo';
  const show=multiMode||selSet.length>1;
  bar.classList.toggle('on',show);
  if(show)$('multicnt').textContent=`${selSet.length} seleccionado${selSet.length===1?'':'s'}`;
}
/* AJUSTE 4: Corregir el botón LISTO al seleccionar varios objetos */
$('multidone').onclick=()=>{
  if(activeGroup){
    const grp=activeGroup;
    activeGroup=null;
    sel=grp;selSet=[grp];multiMode=false;
    toast('Saliste del grupo');
    renderAll();return;
  }
  multiMode=false;
  if(selSet.length>1){
    sel=selSet[selSet.length-1];
    selSet=sel?[sel]:[];
  }
  openPanel(null);
  updateMultiBar();
  renderAll();
};

$('aligngrid').onclick=e=>{
  const b=e.target.closest('[data-al]');if(!b)return;
  const mode=b.dataset.al;
  const list=selSet.filter(L=>L&&L.vis&&!L.locked);
  if(list.length<2){toast('Selecciona al menos 2 objetos desbloqueados');return}
  snap();
  const boxes=list.map(getLayerBox);
  const minX=Math.min(...boxes.map(x=>x.minX));
  const maxX=Math.max(...boxes.map(x=>x.maxX));
  const minY=Math.min(...boxes.map(x=>x.minY));
  const maxY=Math.max(...boxes.map(x=>x.maxY));
  const midX=(minX+maxX)/2;
  const midY=(minY+maxY)/2;

  if(mode==='left')boxes.forEach(x=>x.L.x+=minX-x.minX);
  else if(mode==='center')boxes.forEach(x=>x.L.x+=midX-x.cx);
  else if(mode==='right')boxes.forEach(x=>x.L.x+=maxX-x.maxX);
  else if(mode==='top')boxes.forEach(x=>x.L.y+=minY-x.minY);
  else if(mode==='middle')boxes.forEach(x=>x.L.y+=midY-x.cy);
  else if(mode==='bottom')boxes.forEach(x=>x.L.y+=maxY-x.maxY);
  else if(mode==='hdist'&&boxes.length>2){
    const sorted=[...boxes].sort((a,c)=>a.cx-c.cx);
    const totalW=sorted.reduce((s,x)=>s+x.w,0);
    const gap=(maxX-minX-totalW)/(sorted.length-1);
    let curX=minX;
    sorted.forEach(x=>{x.L.x+=curX-x.minX;curX+=x.w+gap});
  }else if(mode==='vdist'&&boxes.length>2){
    const sorted=[...boxes].sort((a,c)=>a.cy-c.cy);
    const totalH=sorted.reduce((s,x)=>s+x.h,0);
    const gap=(maxY-minY-totalH)/(sorted.length-1);
    let curY=minY;
    sorted.forEach(x=>{x.L.y+=curY-x.minY;curY+=x.h+gap});
  }
  toast('Alineación aplicada');
};

function addTextLayer(){
  snap();
  const L={
    kind:'text',name:'Texto',txt:'Texto',ff:'Montserrat',fs:54,col:'#1e1b4b',fillAlpha:1,
    bold:true,italic:false,underline:false,strike:false,upper:false,align:'center',
    ls:0,lh:1.15,boxW:0,tefx:'none',tefxList:[],
    tefxCfg:{
      shadow:{amt:50,col:'#7c3aed',alpha:1},float:{amt:50,col:'#0f172a',alpha:1},outline:{amt:50,col:'#7c3aed',alpha:1},
      neon:{amt:50,col:'#7c3aed',alpha:1},echo:{amt:50,col:'#7c3aed',alpha:1},offset:{amt:50,col:'#7c3aed',alpha:1},bg:{amt:50,col:'#fde047',alpha:1}
    },
    x:activeGroup?0:W/2,y:activeGroup?0:H/2,w:180,h:70,sc:100,rot:0,op:100,fh:false,fv:false,locked:false,vis:true,st:0,en:T,
    inT:'none',inD:.6,inE:'out',lpT:'none',lpS:1,lpI:50,outT:'none',outD:.6,outE:'out'
  };
  measureTextLayer(L);
  const pool=activeGroup?(activeGroup.children||layers):layers;
  pool.push(L);sel=L;selSet=[L];multiMode=false;
  renderAll();
  openPanel('tedit');
}
let txtSnapDone=false;
$('tinput').onfocus=()=>{txtSnapDone=false};
$('tinput').oninput=e=>{
  if(!sel||sel.kind!=='text')return;
  if(!txtSnapDone){snap();txtSnapDone=true}
  sel.txt=e.target.value;sel.name=(sel.txt||'Texto').slice(0,18);
  measureTextLayer(sel);renderSideLayers();renderTL();
};

const FONTS=[
  ['Montserrat','Montserrat Modern'],['Source Sans 3','Source Sans 3'],['Poppins','Poppins Clean'],
  ['Oswald','Oswald Condensed'],['Anton','Anton Impact'],['Bebas Neue','Bebas Neue'],
  ['Playfair Display','Playfair Serif'],['Merriweather','Merriweather'],['Cinzel','Cinzel Classic'],
  ['Lobster','Lobster Script'],['Pacifico','Pacifico Brush'],['Caveat','Caveat Hand'],
  ['Permanent Marker','Marker'],['Fredoka','Fredoka Round'],['Righteous','Righteous Retro'],
  ['Rubik Bubbles','Rubik Bubbles'],['Comic Neue','Comic Neue'],['Roboto Mono','Roboto Mono'],
  ['Abril Fatface','Abril Fatface'],['Alfa Slab One','Alfa Slab One'],['Amatic SC','Amatic SC'],
  ['Archivo Black','Archivo Black'],['Bangers','Bangers Comic'],['Black Ops One','Black Ops'],
  ['Comfortaa','Comfortaa Soft'],['Courgette','Courgette Script'],['Creepster','Creepster Horror'],
  ['Dancing Script','Dancing Script'],['DM Serif Display','DM Serif'],['Gloria Hallelujah','Gloria Hand'],
  ['Great Vibes','Great Vibes'],['Indie Flower','Indie Flower'],['Josefin Sans','Josefin Sans'],
  ['Kaushan Script','Kaushan Brush'],['Lilita One','Lilita One'],['Lora','Lora Serif'],
  ['Luckiest Guy','Luckiest Guy'],['Monoton','Monoton Neon'],['Nunito','Nunito Round'],
  ['Orbitron','Orbitron Sci-Fi'],['Patrick Hand','Patrick Hand'],['Press Start 2P','Press Start 2P'],
  ['Quicksand','Quicksand Soft'],['Raleway','Raleway Bold'],['Rubik Mono One','Rubik Mono'],
  ['Russo One','Russo One'],['Sacramento','Sacramento Script'],['Satisfy','Satisfy Brush'],
  ['Shadows Into Light','Shadows Hand'],['Space Grotesk','Space Grotesk'],
  ['Allura','Allura Script'],['Architects Daughter','Architects Daughter'],['Barlow Condensed','Barlow Condensed'],['Bitter','Bitter Slab'],['Bungee','Bungee Urbano'],['Bungee Shade','Bungee Shade'],['Chewy','Chewy Divertida'],['Concert One','Concert One'],['Cormorant Garamond','Cormorant Elegante'],['DM Sans','DM Sans'],['Fjalla One','Fjalla One'],['Fugaz One','Fugaz Deportiva'],['Inter','Inter UI'],['League Spartan','League Spartan'],['Libre Baskerville','Baskerville'],['Marcellus','Marcellus Clásica'],['Passion One','Passion One'],['Rock Salt','Rock Salt Graffiti'],['Sigmar One','Sigmar One'],['Special Elite','Máquina de Escribir'],['Staatliches','Staatliches'],['Teko','Teko Tech'],['Work Sans','Work Sans'],['Yellowtail','Yellowtail Retro'],['Yeseva One','Yeseva Elegante']
];
function remeasureAllText(list){
  (list||layers).forEach(L=>{
    if(L.kind==='text')measureTextLayer(L);
    else if(L.kind==='group'&&Array.isArray(L.children))remeasureAllText(L.children);
  });
}
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>remeasureAllText());
function renderFontPanel(){
  if(!sel||sel.kind!=='text')return;
  const keep=$('tfontgrid').scrollTop;
  $('tfontgrid').innerHTML=FONTS.map(([ff,lbl])=>`
    <button class="fcard ${sel.ff===ff?'on':''}" data-ff="${ff}">
      <b style="font-family:'${ff}',sans-serif">${esc((sel.txt||'Texto').slice(0,14))}</b>
      <small>${lbl}</small>
    </button>`).join('');
  $('tfontgrid').scrollTop=keep;
  $('tfontgrid').querySelectorAll('.fcard').forEach(b=>b.onclick=()=>{
    snap();sel.ff=b.dataset.ff;measureTextLayer(sel);renderFontPanel();renderSideLayers();
    if(document.fonts&&document.fonts.load){
      const L=sel,ff=b.dataset.ff;
      document.fonts.load(`${L.bold?'700 ':'400 '}20px "${ff}"`).then(()=>{if(L.ff===ff)measureTextLayer(L)}).catch(()=>{});
    }
  });
}

$('tsizerng').onpointerdown=()=>snap();
$('tsizerng').oninput=e=>{
  if(!sel)return;
  const v=Math.max(1,+e.target.value);
  if(v>=+$('tsizerng').max)$('tsizerng').max=v*2;
  sel.fs=v;$('tsizeval').textContent=sel.fs+' pt';measureTextLayer(sel);
};

function renderTextStylePanel(){
  if(!sel||sel.kind!=='text')return;
  $('tstylechips').querySelectorAll('[data-ts]').forEach(b=>b.classList.toggle('on',!!sel[b.dataset.ts]));
}
$('tstylechips').onclick=e=>{
  const b=e.target.closest('[data-ts]');if(!b||!sel)return;
  snap();sel[b.dataset.ts]=!sel[b.dataset.ts];measureTextLayer(sel);renderTextStylePanel();
};
function renderTextAlignPanel(){
  if(!sel||sel.kind!=='text')return;
  $('talignchips').querySelectorAll('[data-ta]').forEach(b=>b.classList.toggle('on',sel.align===b.dataset.ta));
}
$('talignchips').onclick=e=>{
  const b=e.target.closest('[data-ta]');if(!b||!sel)return;
  snap();sel.align=b.dataset.ta;renderTextAlignPanel();
};
$('tls').onpointerdown=()=>snap();
$('tls').oninput=e=>{if(!sel)return;sel.ls=+e.target.value;$('tlsv').textContent=sel.ls;measureTextLayer(sel)};
$('tlh').onpointerdown=()=>snap();
$('tlh').oninput=e=>{if(!sel)return;sel.lh=+e.target.value;$('tlhv').textContent=sel.lh.toFixed(2);measureTextLayer(sel)};

const TEXT_EFX=[
  ['none','Ninguno'],['shadow','Sombra'],['float','Flotante'],['outline','Contorno'],
  ['neon','Neón'],['echo','Eco'],['offset','Desplazado'],['bg','Fondo']
];
function renderTextEffectsPanel(){
  if(!sel||sel.kind!=='text')return;
  const list=ensureTextEffects(sel);
  if(!list.includes(tefxActive)&&list.length)tefxActive=list[list.length-1];
  const cfg=sel.tefxCfg[tefxActive]||{amt:50,col:'#7c3aed',alpha:1};
  const showDetail=list.length>0&&list.includes(tefxActive);
  $('tefxbox').innerHTML=`
    <div class="fx-grid">${TEXT_EFX.map(([v,lbl])=>{
      const isNone=v==='none'&&!list.length;
      const isSel=v!=='none'&&tefxActive===v&&list.includes(v);
      const isAct=v!=='none'&&list.includes(v);
      return`<button class="fx-card ${isNone||isSel?'on':''} ${isAct?'multi-on':''}" data-te="${v}">
        <span class="fx-ico">
          <b style="font-size:16px;font-weight:900">Ag</b>
          <span class="fx-gear"><svg viewBox="0 0 24 24"><line x1="4" y1="8" x2="20" y2="8"/><circle cx="9" cy="8" r="2"/><line x1="4" y1="16" x2="20" y2="16"/><circle cx="15" cy="16" r="2"/></svg></span>
        </span>
        <span>${lbl}</span>
      </button>`;
    }).join('')}
    </div>
    ${showDetail?`
      <div class="row"><label>Intensidad</label><input type="range" id="teamt" min="10" max="100" value="${cfg.amt||50}"><div class="valbox" id="teamtv">${cfg.amt||50}%</div></div>
      ${tefxActive!=='float'?`
        <div class="row"><label>Color efecto</label>
          <button type="button" class="chip" id="tecolbtn" style="display:flex;align-items:center;justify-content:center;gap:8px">
            <span style="width:18px;height:18px;border-radius:50%;border:1.5px solid #cbd5e1;background:${cfg.col||'#7c3aed'}"></span>
            <span>${(cfg.col||'#7c3aed').toUpperCase()}</span>
          </button>
        </div>
      `:''}
    `:''}`;
  $('tefxbox').querySelectorAll('[data-te]').forEach(b=>b.onclick=()=>{
    const v=b.dataset.te;
    snap();
    if(v==='none'){sel.tefxList=[];sel.tefx='none'}
    else if(sel.tefxList.includes(v)){
      sel.tefxList=sel.tefxList.filter(x=>x!==v);
      sel.tefx=sel.tefxList[sel.tefxList.length-1]||'none';
      if(tefxActive===v&&sel.tefxList.length)tefxActive=sel.tefxList[sel.tefxList.length-1];
    }else{sel.tefxList.push(v);sel.tefx=v;tefxActive=v}
    measureTextLayer(sel);renderTextEffectsPanel();
  });
  if($('teamt')){$('teamt').onpointerdown=()=>snap();$('teamt').oninput=e=>{cfg.amt=+e.target.value;$('teamtv').textContent=cfg.amt+'%';measureTextLayer(sel)}}
  if($('tecolbtn')){$('tecolbtn').onclick=()=>openPanel('tefxcolor')}
}

function makeThumb(c){
  const t=document.createElement('canvas');t.width=76;t.height=76;
  const x=t.getContext('2d'),s=Math.max(76/c.width,76/c.height);
  x.drawImage(c,(76-c.width*s)/2,(76-c.height*s)/2,c.width*s,c.height*s);
  return t.toDataURL('image/png');
}
async function decodeLayer(file){
  const fr=[],mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  if(file.type==='image/gif'&&'ImageDecoder' in window){
    const dec=new ImageDecoder({data:await file.arrayBuffer(),type:'image/gif'});
    await dec.tracks.ready;await dec.completed;
    for(let i=0;i<dec.tracks.selectedTrack.frameCount;i++){
      const{image}=await dec.decode({frameIndex:i}),c=mk(image.displayWidth,image.displayHeight);
      c.getContext('2d').drawImage(image,0,0);fr.push({c,d:Math.max(20,(image.duration||100000)/1000)});image.close();
    }
  }else{
    const b=await createImageBitmap(file),k=Math.min(1,1600/Math.max(b.width,b.height)),c=mk(Math.round(b.width*k),Math.round(b.height*k));
    c.getContext('2d').drawImage(b,0,0,c.width,c.height);fr.push({c,d:100});
  }
  return{kind:'image',name:file.name.replace(/\.[^.]+$/,'').replace(/[<>&]/g,''),fr,origFr:fr.map(x=>({c:x.c,d:x.d})),thumb:makeThumb(fr[0].c),tot:fr.reduce((a,f)=>a+f.d,0),w:fr[0].c.width,h:fr[0].c.height};
}
$('afile').onchange=async e=>{
  const files=[...e.target.files];
  if(repTarget&&files[0]){
    try{
      const d=await decodeLayer(files[0]);snap();
      const boxW=repTarget.w*repTarget.sc/100;
      Object.assign(repTarget,d,{cl:0,cr:0,ct:0,cb:0,aiDone:false,sc:Math.max(5,Math.round(boxW/d.w*100))});
      renderAll();toast('Imagen reemplazada');
    }catch(err){toast('Error: '+err.message)}
    repTarget=null;e.target.value='';return;
  }
  for(const f of files){
    try{
      const d=await decodeLayer(f);snap();
      const L=Object.assign(d,{
        x:activeGroup?0:W/2,y:activeGroup?0:H/2,
        sc:Math.round(Math.min(1,.58*W/d.w,.58*H/d.h)*100),rot:0,op:100,rd:0,fh:false,fv:false,locked:false,vis:true,st:0,en:T,
        efx:{shadowType:'none',shadowBlur:16,shadowCol:'#000000',shadowAlpha:0.45,shadowAngle:45,shadowDist:8,blend:'normal',tone:'none',toneSh:'#1e3a8a',toneHi:'#34d399',toneMix:1},
        cl:0,cr:0,ct:0,cb:0,inT:'none',inD:.6,inE:'out',lpT:'none',lpS:1,lpI:50,outT:'none',outD:.6,outE:'out'
      });
      const pool=activeGroup?(activeGroup.children||layers):layers;
      pool.push(L);sel=L;selSet=[L];multiMode=false;openPanel(null);renderAll();
    }catch(err){toast('No se pudo abrir: '+err.message)}
  }
  e.target.value='';
};

const PX_PER_UNIT={dpi:1,cm:96/2.54,mm:96/25.4};
function pxToUnit(px,u){return u==='dpi'?Math.round(px):Math.round((px/PX_PER_UNIT[u])*100)/100}
function unitToPx(val,u){return clamp(Math.round(val*(PX_PER_UNIT[u]||1)),32,4096)}
function syncSizeInputs(){
  if(!$('sz_w'))return;
  const u=$('sz_unit').value;
  $('sz_w').value=pxToUnit(W,u);$('sz_h').value=pxToUnit(H,u);
}
function applyCanvasSize(nw,nh){
  if(nw===W&&nh===H)return;
  snap();
  stashScene();
  scenes.forEach((sc,i)=>{delete sc._th;if(i!==curScene)sc.layers.forEach(L=>{L.x*=nw/W;L.y*=nh/H})});
  layers.forEach(L=>{L.x*=nw/W;L.y*=nh/H});
  W=nw;H=nh;ac.width=W;ac.height=H;
  document.querySelectorAll('[data-sz]').forEach(x=>x.classList.toggle('on',x.dataset.sz===W+'x'+H));
  syncSizeInputs();
  if(panel==='export')updateExportUI();
}
document.querySelectorAll('[data-sz]').forEach(b=>b.onclick=()=>{
  const[nw,nh]=b.dataset.sz.split('x').map(Number);applyCanvasSize(nw,nh);
});
$('sz_unit').onchange=()=>syncSizeInputs();
$('sz_w').onchange=e=>{const v=parseFloat(e.target.value);if(!isFinite(v)||v<=0){syncSizeInputs();return}applyCanvasSize(unitToPx(v,$('sz_unit').value),H)};
$('sz_h').onchange=e=>{const v=parseFloat(e.target.value);if(!isFinite(v)||v<=0){syncSizeInputs();return}applyCanvasSize(W,unitToPx(v,$('sz_unit').value))};

function setABg(v){
  aBg=v;$('abT').classList.toggle('on',!v);$('abC').classList.toggle('on',v);
  $('abcolorrow').style.display=v?'':'none';renderFooter();
}
$('abT').onclick=()=>{snap();setABg(false)};
$('abC').onclick=()=>{snap();setABg(true)};
$('abcol').oninput=e=>{aBgRGB=hex2(e.target.value);$('abhex').value=rgb2(aBgRGB).toUpperCase();renderFooter()};
$('abhex').oninput=e=>{const c=hex2(e.target.value);if(c){aBgRGB=c;$('abcol').value=rgb2(c);renderFooter()}};

function renderList(){
  const pool=activeGroup?(activeGroup.children||[]):layers;
  $('alist').innerHTML=[...pool].reverse().map(L=>`<div class="ly ${(L===sel||selSet.includes(L))?'on':''}" data-i="${pool.indexOf(L)}">
    ${L.kind==='group'?'<div class="ly-t">📁</div>':L.kind==='text'?'<div class="ly-t">T</div>':L.kind==='shape'?'<div class="ly-t">◆</div>':`<img src="${L.thumb}" alt="">`}
    <span>${L.locked?'🔒 ':''}${esc(L.kind==='text'?L.txt:L.name)}</span>
    <button data-a="lk" title="Bloquear">${L.locked?'🔒':'🔓'}</button>
    <button data-a="v" title="Mostrar/Ocultar">${L.vis?'👁':'🚫'}</button>
    <button data-a="x" title="Eliminar">🗑</button></div>`).join('')||'<div class="hint">Toca 📷 Cargar o T Texto para empezar</div>';
}
$('alist').onclick=e=>{
  const row=e.target.closest('.ly');if(!row)return;
  const pool=activeGroup?(activeGroup.children||layers):layers;
  const i=+row.dataset.i,a=e.target.dataset.a,L=pool[i];
  if(a)snap();
  if(a==='lk')L.locked=!L.locked;
  else if(a==='v')L.vis=!L.vis;
  else if(a==='x'){pool.splice(i,1);selSet=selSet.filter(x=>x!==L);if(sel===L)sel=selSet[selSet.length-1]||pool[pool.length-1]||null}
  else{sel=L;selSet=[L];multiMode=false}
  renderAll();
};

/* ===== Línea de tiempo: zoom, indicador, selección de clips y recorte ===== */
const TL_LBL=72,TL_MIN=.2,TL_EPS=1e-6;
let tlZoom=1;
const tlLaneW=()=>Math.max(40,($('tlwrap').clientWidth-TL_LBL)*tlZoom);
const tlFmtZ=z=>(Math.round(z*100)/100)+'×';

/* coherencia de la selección: otra selección (lienzo, capas...) reemplaza al clip */
function tlSync(){
  if(!tlSel)return;
  if(!layers.includes(tlSel)||sel||selSet.length){
    const gone=!sel&&!selSet.length;
    tlSel=null;
    if(panel==='tldur'||(panel==='anim'&&gone))openPanel(null);
  }
}
function tlMarkOn(){
  document.querySelectorAll('#atl .tr').forEach(r=>{
    const on=layers[+r.dataset.i]===tlSel;
    r.classList.toggle('on',on);
    const b=r.querySelector('.tb');if(b)b.classList.toggle('on',on);
  });
}
/* selecciona un clip SIN seleccionar el objeto en el lienzo ni mostrar su menú flotante */
function tlSelectClip(L){
  sel=null;selSet=[];multiMode=false;menuOpen=false;
  $('ctxmenu').classList.remove('on');
  tlSel=L;
  if(panel==='tldur')tlDurInit();
  else if(panel)openPanel(null);
  renderList();renderSideLayers();updateMultiBar();renderFooter();tlMarkOn();
}

function renderTL(){
  const wrap=$('tlwrap');if(!wrap)return;
  tlSync();
  const TT=projT(),S0=sceneStart(curScene);
  wrap.style.setProperty('--tt',TT);
  wrap.style.setProperty('--z',tlZoom);
  const pps=tlLaneW()/TT;
  const ls=[.1,.2,.5,1,2,5,10].find(x=>x*pps>=46)||10;
  const mn={.1:.1,.2:.1,.5:.1,1:.5,2:.5,5:1,10:2}[ls];
  let tk='';
  const n=Math.floor(TT/mn+1e-6);
  for(let q=0;q<=n;q++){
    const sec=q*mn,left=sec/TT*100,mj=Math.abs(sec/ls-Math.round(sec/ls))<1e-6;
    tk+=`<div class="tl-tick ${mj?'mj':''}" style="left:${left}%"></div>`;
    if(mj){
      const lab=ls<1?sec.toFixed(1):String(Math.round(sec*100)/100);
      tk+=`<div class="tl-tick-l ${q===0?'f':(sec>=TT-1e-6?'e':'')}" style="left:${left}%">${lab}s</div>`;
    }
  }
  $('tlrlane').innerHTML=tk;
  const icon=L=>L.kind==='group'?'<div class="tb-tbadge">📁</div>':L.kind==='text'?'<div class="tb-tbadge">T</div>':L.kind==='shape'?'<div class="tb-tbadge">◆</div>':`<img src="${L.thumb}" alt="">`;
  $('atl').innerHTML=layers.length?layers.map((L,i)=>{
    const on=(L===tlSel||L===sel||selSet.includes(L)),dur=Math.max(.01,L.en-L.st),nm=esc(L.kind==='text'?L.txt:L.name);
    const inW=(L.inT&&L.inT!=='none'&&L.inD>0)?clamp(L.inD/dur,0,1)*100:0;
    const outW=(L.outT&&L.outT!=='none'&&L.outD>0)?clamp(L.outD/dur,0,1)*100:0;
    const lp=L.lpT&&L.lpT!=='none';
    return `<div class="tr ${on?'on':''}" data-i="${i}">
      <div class="tr-lbl" data-i="${i}" title="${nm}">${icon(L)}<span>${nm}</span></div>
      <div class="tr-lane">
        <div class="tb ${on?'on':''}" data-i="${i}" style="left:${(S0+L.st)/TT*100}%;width:${(L.en-L.st)/TT*100}%">
          ${inW?`<div class="tb-an an-in" style="width:${inW}%"></div>`:''}
          ${outW?`<div class="tb-an an-out" style="width:${outW}%"></div>`:''}
          ${lp?'<div class="tb-an an-lp"></div>':''}
          <i class="l" data-e="l"></i>
          <span class="tb-n">${nm}</span>
          <b class="tb-d">${(L.en-L.st).toFixed(1)}s</b>
          <i class="r" data-e="r"></i>
        </div></div></div>`;
  }).join(''):'<div class="tl-empty">Aún no hay capas</div>';
  renderScenesStrip(TT,S0);
  tlTick(true);
}
$('adur').onpointerdown=()=>snap();
$('adur').oninput=e=>{
  const n=+e.target.value,r=n/T;layers.forEach(L=>{L.st=r1(L.st*r);L.en=r1(L.en*r)});
  T=n;if(scenes[curScene])scenes[curScene].T=n;
  if(tm>=T)tm=Math.max(0,T-.01);$('adurv').textContent=n.toFixed(1)+'s';$('atot').textContent=fmtClock(projT());renderTL();
  if(panel==='tldur')tlDurInit();
};

/* Zoom horizontal (solo cambia la escala visual, nunca los tiempos de los clips) */
function tlSetZoom(z,anchorClientX){
  z=clamp(Math.round(z*100)/100,1,8);
  const wrap=$('tlwrap'),wr=wrap.getBoundingClientRect();
  const oldLw=tlLaneW();
  let ax=anchorClientX!==undefined?anchorClientX-wr.left:TL_LBL+gTime()/projT()*oldLw-wrap.scrollLeft;
  if(ax<TL_LBL||ax>wrap.clientWidth)ax=TL_LBL+(wrap.clientWidth-TL_LBL)/2;
  const at=(ax+wrap.scrollLeft-TL_LBL)/oldLw*projT();
  tlZoom=z;
  $('tlzoom').value=z;$('tlzv').textContent=tlFmtZ(z);
  renderTL();
  const newLw=tlLaneW();
  wrap.scrollLeft=Math.max(0,TL_LBL+at/projT()*newLw-ax);
}
$('tlzoom').oninput=e=>tlSetZoom(+e.target.value);
$('tlzin').onclick=()=>tlSetZoom(tlZoom*1.5);
$('tlzout').onclick=()=>tlSetZoom(tlZoom/1.5);
$('tlzfit').onclick=()=>{tlSetZoom(1);$('tlwrap').scrollLeft=0};
$('tlwrap').addEventListener('wheel',e=>{
  if(!(e.ctrlKey||e.metaKey))return;
  e.preventDefault();tlSetZoom(tlZoom*(e.deltaY<0?1.15:1/1.15),e.clientX);
},{passive:false});
window.addEventListener('resize',()=>{if(tlOpen)renderTL()});

/* Indicador de reproducción manipulable */
let phDrag=null;
/* v = tiempo GLOBAL del proyecto; cambia de escena automáticamente */
function tlSeekTo(v,exact){
  const TT=projT();v=clamp(v,0,TT);
  let i=sceneIdxAt(v),loc=v-sceneStart(i);
  if(!exact){
    if(loc>=scenes[i].T-.05){if(i<scenes.length-1){i++;loc=0}else loc=Math.max(0,scenes[i].T-.01)}
    loc=r1(loc);
  }
  if(i!==curScene)switchScene(i);
  tm=Math.max(0,loc);
  animPreview=null;
}
/* mantiene visible el indicador (retroceder/avanzar/ir al inicio/cambio de escena) */
function tlReveal(){
  if(!tlOpen)return;
  const w=$('tlwrap'),x=TL_LBL+gTime()/projT()*tlLaneW();
  const v0=w.scrollLeft+TL_LBL,v1=w.scrollLeft+w.clientWidth;
  if(x<v0+8)w.scrollLeft=Math.max(0,x-TL_LBL-40);
  else if(x>v1-24)w.scrollLeft=Math.max(0,x-w.clientWidth+60);
}
function tlHome(){
  if(playing)setPlaying(false);
  animPreview=null;
  tlSeekTo(0);
  $('tlwrap').scrollLeft=0;
}
$('tlhome').onclick=tlHome;
function tlSeekX(x){
  const r=$('tlrlane').getBoundingClientRect();if(!r.width)return;
  tlSeekTo((x-r.left)/r.width*projT()); /* la regla abarca TODO el proyecto, no solo la escena activa */
}
function tlEdgeScroll(x){
  const wrap=$('tlwrap'),r=wrap.getBoundingClientRect();
  if(tlZoom<=1)return;
  if(x>r.right-26)wrap.scrollLeft+=14;
  else if(x<r.left+TL_LBL+26)wrap.scrollLeft-=14;
}
function phStart(e){
  if(e.button!==undefined&&e.button!==0&&e.pointerType==='mouse')return;
  e.preventDefault();e.stopPropagation();
  const el=e.currentTarget;
  phDrag={el,id:e.pointerId};
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  if(playing)setPlaying(false);
  animPreview=null;
  tlSeekX(e.clientX);
}
function phMove(e){if(phDrag&&phDrag.id===e.pointerId){e.preventDefault();phDrag.lastX=e.clientX;tlSeekX(e.clientX)}}
function phEnd(e){if(phDrag&&phDrag.id===e.pointerId)phDrag=null}
['tlrlane','phhead'].forEach(id=>{
  const el=$(id);
  el.addEventListener('pointerdown',phStart);
  el.addEventListener('pointermove',phMove);
  el.addEventListener('pointerup',phEnd);
  el.addEventListener('pointercancel',phEnd);
});
function tlStep(d){
  if(playing)setPlaying(false);
  const gt=gTime(),g=Math.round(gt*10);
  let n=d>0?(Math.abs(gt*10-g)<1e-6?g+1:Math.ceil(gt*10)):(Math.abs(gt*10-g)<1e-6?g-1:Math.floor(gt*10));
  tlSeekTo(n/10);tlReveal();
}
$('tlback').onclick=()=>tlStep(-1);
$('tlfwd').onclick=()=>tlStep(1);


/* ===== Tira de escenas (línea de tiempo global) ===== */
function renderScenesStrip(TT,S0){
  const box=$('tlscenes');if(!box)return;
  let h='',a=0;
  scenes.forEach((sc,i)=>{
    h+=`<div class="sc ${i===curScene?'on':''} ${i%2?'alt':''}" data-i="${i}" style="left:${a/TT*100}%;width:${sc.T/TT*100}%" title="Escena ${i+1} · ${sc.T.toFixed(1)} s"><img src="${sceneThumb(i)}" alt="" draggable="false"><span class="sc-n">${i+1}</span><b class="sc-d">${sc.T.toFixed(1)}s</b></div>`;
    a+=sc.T;
  });
  a=0;
  scenes.forEach((sc,i)=>{
    a+=sc.T;
    if(i<scenes.length-1){
      const has=sc.tr&&sc.tr.type&&sc.tr.type!=='none';
      const nm=has?(TR_LIST.find(x=>x[0]===sc.tr.type)||[0,'Transición'])[1]:'Agregar transición';
      h+=`<button type="button" class="sc-plus ${has?'has':''}" data-g="${i}" style="left:${a/TT*100}%" title="${nm}" aria-label="Transición entre escena ${i+1} y ${i+2}">+</button>`;
    }
  });
  box.innerHTML=h;
  /* las demás escenas se atenúan en las pistas de capas para ver dónde empieza y termina la activa */
  let dm='';
  if(S0>1e-6)dm+=`<div class="tl-dim" style="left:0;width:${S0/TT*100}%"></div>`;
  const e0=S0+scenes[curScene].T;
  if(e0<TT-1e-6)dm+=`<div class="tl-dim" style="left:${e0/TT*100}%;width:${(TT-e0)/TT*100}%"></div>`;
  $('tldim').innerHTML=dm;
}
let scDrag=null;
$('tlscenes').addEventListener('pointerdown',e=>{
  if(e.target.closest('.sc-plus'))return;
  const b=e.target.closest('.sc');if(!b)return;
  if(e.button!==undefined&&e.button!==0&&e.pointerType==='mouse')return;
  scDrag={i:+b.dataset.i,b,x0:e.clientX,moved:false,id:e.pointerId,sl0:$('tlwrap').scrollLeft,ind:null,to:+b.dataset.i};
  try{b.setPointerCapture(e.pointerId)}catch(_){}
});
$('tlscenes').addEventListener('pointermove',e=>{
  const d=scDrag;if(!d||d.id!==e.pointerId)return;
  const wrap=$('tlwrap'),lane=$('tlscenes'),lw=lane.getBoundingClientRect().width||1,TT=projT();
  const dxp=(e.clientX-d.x0)+(wrap.scrollLeft-d.sl0);
  if(!d.moved){
    if(Math.abs(e.clientX-d.x0)<6)return;
    d.moved=true;d.b.classList.add('drag');
    d.ind=document.createElement('div');d.ind.className='sc-ind';lane.appendChild(d.ind);
    if(playing)setPlaying(false);
  }
  e.preventDefault();
  tlEdgeScroll(e.clientX);
  d.b.style.transform=`translateX(${dxp}px)`;
  /* destino: cuántas de las otras escenas quedan a la izquierda del centro de la arrastrada */
  const cx=sceneStart(d.i)+scenes[d.i].T/2+dxp/lw*TT;
  let to=0,acc=0,pos=0;
  scenes.forEach((sc,k)=>{
    if(k===d.i)return;
    if(acc+sc.T/2<cx){to++;pos=acc+sc.T}
    acc+=sc.T;
  });
  d.to=to;
  d.ind.style.left=(pos/TT*100)+'%';
});
function scEnd(e){
  const d=scDrag;if(!d||d.id!==e.pointerId)return;
  scDrag=null;
  if(d.ind)d.ind.remove();
  d.b.classList.remove('drag');d.b.style.transform='';
  if(e.type==='pointercancel')return;
  if(d.moved){reorderScene(d.i,d.to);return}
  /* toque: ir a esa escena (al inicio de la misma) y seleccionarla */
  if(d.i!==curScene){
    if(playing)setPlaying(false);
    tlSeekTo(sceneStart(d.i));tlReveal();
  }
  sel=null;selSet=[];multiMode=false;tlSel=null;menuOpen=false;$('ctxmenu').classList.remove('on');
  if(panel&&panel!=='scdur'&&!['trans','export','files','size','canvasbg'].includes(panel))openPanel(null);
  scSel=true;renderAll();
}
$('tlscenes').addEventListener('pointerup',scEnd);
$('tlscenes').addEventListener('pointercancel',scEnd);
$('tlscenes').addEventListener('click',e=>{
  const p=e.target.closest('.sc-plus');if(!p)return;
  transGap=+p.dataset.g;
  openPanel('trans');
});
$('tlnewscene').onclick=addScene;

/* Panel de transición entre la escena `transGap` y la siguiente */
function renderTransPanel(){
  stashScene();
  const A=scenes[transGap],B=scenes[transGap+1];
  if(!A||!B){openPanel(null);return}
  const tr=A.tr&&A.tr.type&&A.tr.type!=='none'?A.tr:null,cur=tr?tr.type:'none';
  $('trans_info').textContent='Entre la escena '+(transGap+1)+' y la escena '+(transGap+2)+'. Ocurre durante el final de la escena '+(transGap+1)+'.';
  $('trchips').innerHTML=TR_LIST.map(([id,nm])=>`<button type="button" class="chip ${id===cur?'on':''}" data-tr="${id}">${nm}</button>`).join('');
  const mx=Math.max(.2,Math.min(2,Math.floor(A.T*10)/10)),dv=clamp(tr?tr.d:1,.2,mx);
  const r=$('trdur');r.max=mx;r.value=dv;r.disabled=!tr;
  $('trdurv').textContent=dv.toFixed(1)+'s';
}
$('trchips').onclick=e=>{
  const c=e.target.closest('[data-tr]');if(!c)return;
  stashScene();
  const A=scenes[transGap];if(!A)return;
  snap();
  const id=c.dataset.tr;
  if(id==='none')A.tr=null;
  else{
    const mx=Math.max(.2,Math.min(2,Math.floor(A.T*10)/10));
    A.tr={type:id,d:clamp(A.tr&&A.tr.d?A.tr.d:1,.2,mx),e:'out'};
  }
  renderTransPanel();renderTL();
  if(A.tr){ /* coloca el indicador poco antes de la transición para verla al reproducir */
    if(playing)setPlaying(false);
    tlSeekTo(Math.max(sceneStart(transGap),sceneStart(transGap)+A.T-A.tr.d-.5));tlReveal();
  }
};
$('trdur').onpointerdown=()=>snap();
$('trdur').oninput=e=>{
  stashScene();
  const A=scenes[transGap];if(!A||!A.tr)return;
  A.tr.d=Math.max(.2,Math.min(+e.target.value,A.T));
  $('trdurv').textContent=A.tr.d.toFixed(1)+'s';
};

/* Recorte y división: actúan solo sobre el clip seleccionado desde la línea de tiempo */
function tlInfo(){
  const L=(tlSel&&layers.includes(tlSel))?tlSel:null;
  if(!L)return{L:null,t:0,split:false,ts:false,te:false};
  const t=Math.round(tm*100)/100;
  return{L,t,
    split:t-L.st>=TL_MIN-TL_EPS&&L.en-t>=TL_MIN-TL_EPS,
    ts:t-L.st>TL_EPS&&L.en-t>=TL_MIN-TL_EPS,
    te:L.en-t>TL_EPS&&t-L.st>=TL_MIN-TL_EPS};
}
let _tlSig='';
function tlTick(force){
  if(scSel&&!tlSel&&!sel&&!selSet.length){
    const sb=$('scf_split');
    if(sb)sb.classList.toggle('dis',!splitSceneInfo().can);
  }
  if(tlSel){
    const i=tlInfo(),sig=[i.split,i.ts,i.te].join();
    if(force||sig!==_tlSig){
      _tlSig=sig;
      const a=$('tlf_split'),b=$('tlf_trims'),c=$('tlf_trime');
      if(a)a.classList.toggle('dis',!i.split);
      if(b)b.classList.toggle('dis',!i.ts);
      if(c)c.classList.toggle('dis',!i.te);
    }
  }
  if(!tlOpen)return;
  const TTt=projT(),Gt=sceneStart(curScene)+tm,pct=clamp(Gt/TTt,0,1)*100;
  const hd=$('phhead');if(hd)hd.style.left=`calc(${TL_LBL}px + (100% - ${TL_LBL}px) * ${pct/100})`;
  const pt=$('phtime');if(pt)pt.textContent=Gt.toFixed(1)+'s';
  if(playing&&tlZoom>1&&!phDrag&&!cdrag){
    const w=$('tlwrap'),x=TL_LBL+Gt/TTt*tlLaneW()-w.scrollLeft;
    if(x>w.clientWidth-24||x<TL_LBL+2)w.scrollLeft=Math.max(0,Gt/TTt*tlLaneW()-48);
  }
  /* al arrastrar el indicador hasta el borde visible, la vista lo acompaña (aunque el dedo/ratón esté quieto) */
  if(phDrag&&phDrag.lastX!==undefined){
    const w=$('tlwrap'),r=w.getBoundingClientRect();
    if(w.scrollWidth>w.clientWidth+1){
      let dx=0;
      if(phDrag.lastX>r.right-30)dx=10;else if(phDrag.lastX<r.left+TL_LBL+30)dx=-10;
      if(dx){const o=w.scrollLeft;w.scrollLeft=Math.max(0,o+dx);if(w.scrollLeft!==o)tlSeekX(phDrag.lastX)}
    }
  }
}
function tlAfterEdit(msg){
  renderAll();
  if(panel==='tldur')tlDurInit();
  if(msg)toast(msg);
}
/* Duplicar: copia independiente SOLO del clip seleccionado, colocada justo después del original */
function tlDuplicate(){
  const L=(tlSel&&layers.includes(tlSel))?tlSel:null;
  if(!L){toast('Selecciona un clip en la línea de tiempo');return}
  snap();
  const n=cloneLayer(L);
  n.x+=24;n.y+=24; /* mismo desfase que el Duplicar del lienzo, para distinguir la copia */
  if(n.kind==='group')n.name=getNextGroupName();
  layers.splice(layers.indexOf(L)+1,0,n);
  tlSel=n;
  tlAfterEdit('Clip duplicado');
}
function tlSplit(){
  const i=tlInfo();
  if(!i.L){toast('Selecciona un clip en la línea de tiempo');return}
  if(!i.split){toast('Coloca el indicador dentro del clip (mín. 0.2 s por lado)');return}
  const L=i.L,t=i.t,idx=layers.indexOf(L);
  snap();
  const B=cloneLayer(L);
  B.toff=(L.toff||0)+(t-L.st);   /* el 2.º segmento continúa el contenido y el bucle donde se cortó */
  B.st=t;B.inT='none';           /* sin nueva entrada en el corte */
  L.en=t;L.outT='none';          /* sin salida en el corte; el 2.º conserva la salida original */
  layers.splice(idx+1,0,B);
  tlSel=B;
  tlAfterEdit('Clip dividido');
}
function tlTrimStart(){
  const i=tlInfo();
  if(!i.L){toast('Selecciona un clip en la línea de tiempo');return}
  if(!i.ts){toast('Coloca el indicador dentro del clip (mín. 0.2 s restantes)');return}
  const L=i.L;snap();
  L.toff=(L.toff||0)+(i.t-L.st);L.st=i.t;
  tlAfterEdit('Inicio recortado');
}
function tlTrimEnd(){
  const i=tlInfo();
  if(!i.L){toast('Selecciona un clip en la línea de tiempo');return}
  if(!i.te){toast('Coloca el indicador dentro del clip (mín. 0.2 s restantes)');return}
  const L=i.L;snap();
  L.en=i.t;
  tlAfterEdit('Final recortado');
}

/* Eliminar: borra únicamente el clip seleccionado (su capa) y limpia la selección */
function tlDelete(){
  const L=(tlSel&&layers.includes(tlSel))?tlSel:null;
  if(!L){toast('Selecciona un clip en la línea de tiempo');return}
  snap();
  layers.splice(layers.indexOf(L),1);
  tlSel=null;
  if(panel==='tldur'||panel==='anim')openPanel(null);
  tlAfterEdit('Clip eliminado');
}

/* Duración del clip seleccionado (se ajusta moviendo su final) */
function tlDurMax(L){return Math.max(TL_MIN,Math.floor((T-L.st)*10+TL_EPS)/10)}
function tlDurInit(){
  const L=tlSel&&layers.includes(tlSel)?tlSel:null;if(!L)return;
  const rng=$('tldur_rng');
  rng.min=TL_MIN;rng.max=tlDurMax(L);rng.value=clamp(L.en-L.st,TL_MIN,+rng.max);
  tlDurShow();
}
function tlDurShow(){
  const L=tlSel;if(!L)return;
  $('tldur_v').textContent=(L.en-L.st).toFixed(1)+'s';
  $('tldur_info').textContent='Inicio '+L.st.toFixed(1)+'s · Fin '+L.en.toFixed(1)+'s · Máx. '+tlDurMax(L).toFixed(1)+'s';
}
function tlSetDur(d){
  const L=tlSel&&layers.includes(tlSel)?tlSel:null;if(!L)return;
  d=clamp(d,TL_MIN,tlDurMax(L));
  L.en=Math.min(T,r1(L.st+d));
  $('tldur_rng').value=L.en-L.st;
  tlDurShow();
  renderTL();
}
$('tldur_rng').onpointerdown=()=>snap();
$('tldur_rng').oninput=e=>tlSetDur(+e.target.value);
$('tldur_m').onclick=()=>{if(tlSel){snap();tlSetDur((tlSel.en-tlSel.st)-.1)}};
$('tldur_p').onclick=()=>{if(tlSel){snap();tlSetDur((tlSel.en-tlSel.st)+.1)}};

/* Al tocar el lienzo se abandona la selección de clip (el lienzo sigue su comportamiento habitual) */
$('stagewrap').addEventListener('pointerdown',()=>{
  if(scSel){scSel=false;if(panel==='scdur')openPanel(null);renderFooter()}
  if(!tlSel)return;
  tlSel=null;if(panel==='tldur'||panel==='anim')openPanel(null);
  renderFooter();if(tlOpen)tlMarkOn();
},true);

$('atl').onpointerdown=e=>{
  const lb=e.target.closest('.tr-lbl');
  if(lb){
    const L=layers[+lb.dataset.i];
    if(L)tlSelectClip(L);
    return;
  }
  const b=e.target.closest('.tb');if(!b)return;
  e.stopPropagation();
  const L=layers[+b.dataset.i];
  tlSelectClip(L);
  b.classList.add('dragging');
  cdrag={L,b,edge:e.target.dataset.e||'m',x0:e.clientX,st0:L.st,en0:L.en,to0:L.toff||0,w:b.parentElement.clientWidth||$('atl').clientWidth,id:e.pointerId,snapped:false,sl0:$('tlwrap').scrollLeft};
  try{b.setPointerCapture(e.pointerId)}catch(_){}
};
$('atl').onpointermove=e=>{
  if(!cdrag)return;
  const wrap=$('tlwrap');
  if(!cdrag.snapped){
    if(Math.abs(e.clientX-cdrag.x0)<3)return;
    snap();cdrag.snapped=true;
  }
  tlEdgeScroll(e.clientX);
  const TTc=projT(),S0c=sceneStart(curScene),dx=((e.clientX-cdrag.x0)+(wrap.scrollLeft-cdrag.sl0))/cdrag.w*TTc,L=cdrag.L;
  if(cdrag.edge==='l'){
    L.st=r1(clamp(cdrag.st0+dx,0,L.en-.2));
    L.toff=Math.max(0,cdrag.to0+(L.st-cdrag.st0)); /* recortar el inicio conserva el resto del contenido */
  }
  else if(cdrag.edge==='r')L.en=r1(clamp(cdrag.en0+dx,L.st+.2,T));
  else{const d=cdrag.en0-cdrag.st0;L.st=r1(clamp(cdrag.st0+dx,0,T-d));L.en=r1(L.st+d)}
  const b=cdrag.b,dur=Math.max(.01,L.en-L.st);
  b.style.left=(S0c+L.st)/TTc*100+'%';b.style.width=(L.en-L.st)/TTc*100+'%';
  const d=b.querySelector('.tb-d');if(d)d.textContent=(L.en-L.st).toFixed(1)+'s';
  const ai=b.querySelector('.an-in');if(ai)ai.style.width=clamp((L.inD||0)/dur,0,1)*100+'%';
  const ao=b.querySelector('.an-out');if(ao)ao.style.width=clamp((L.outD||0)/dur,0,1)*100+'%';
};
$('atl').onpointerup=$('atl').onpointercancel=()=>{
  const changed=!!(cdrag&&cdrag.snapped);
  if(cdrag&&cdrag.b)cdrag.b.classList.remove('dragging');
  cdrag=null;renderTL();
  if(panel==='tldur')tlDurInit();
  if(changed)scheduleAutoCopy(250);
};

const bgRGB=()=>hex2($('abgcol').value)||[255,255,255];
$('abgcol').oninput=e=>{$('abghex').value=e.target.value.toUpperCase()};
$('abghex').oninput=e=>{const c=hex2(e.target.value);if(c)$('abgcol').value=rgb2(c)};
let bgLiveRaf=0;
function bgLive(){
  if(!sel||sel.kind!=='image'||sel.aiDone||bgLiveRaf)return;
  bgLiveRaf=requestAnimationFrame(()=>{bgLiveRaf=0;if(sel&&sel.kind==='image'&&!sel.aiDone)applyBgToLayer(sel)});
}
$('abgtol').onpointerdown=$('abgsoft').onpointerdown=()=>snap();
$('abgtol').oninput=e=>{$('abgtolv').textContent=e.target.value;bgLive()};
$('abgsoft').oninput=e=>{$('abgsoftv').textContent=e.target.value;bgLive()};
function detectBgColor(c){
  const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data,bins=new Map();
  const add=(x,y)=>{const i=(y*w+x)*4;if(d[i+3]<128)return;const k=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);const b=bins.get(k)||[0,0,0,0];b[0]++;b[1]+=d[i];b[2]+=d[i+1];b[3]+=d[i+2];bins.set(k,b)};
  const sx=Math.max(1,Math.floor(w/200)),sy=Math.max(1,Math.floor(h/200));
  for(let x=0;x<w;x+=sx){add(x,0);add(x,h-1)}
  for(let y=0;y<h;y+=sy){add(0,y);add(w-1,y)}
  let best=null;bins.forEach(b=>{if(!best||b[0]>best[0])best=b});
  return best?rgb2([Math.round(best[1]/best[0]),Math.round(best[2]/best[0]),Math.round(best[3]/best[0])]):'#ffffff';
}
function initLayerBgUI(){
  if(!sel||sel.kind!=='image')return;
  if(!sel.bgCol&&sel.origFr&&sel.origFr[0])sel.bgCol=detectBgColor(sel.origFr[0].c);
  $('layer_ai').disabled=!!sel.aiDone;
  $('layer_ai').textContent=sel.aiDone?'✓ Fondo IA aplicado':'✨ Quitar fondo con IA';
  $('abgcol').value=sel.bgCol||'#ffffff';$('abghex').value=(sel.bgCol||'#ffffff').toUpperCase();
  $('abgtol').value=sel.bgTol??20;$('abgtolv').textContent=sel.bgTol??20;
  $('abgsoft').value=sel.bgSoft??0;$('abgsoftv').textContent=sel.bgSoft??0;
}
function applyBgToLayer(L){
  const col=bgRGB(),tol=+$('abgtol').value,soft=+$('abgsoft').value;
  L.bgCol=rgb2(col);L.bgTol=tol;L.bgSoft=soft;
  L.fr=L.origFr.map(f=>{
    const c=document.createElement('canvas');c.width=f.c.width;c.height=f.c.height;
    const x=c.getContext('2d');x.drawImage(f.c,0,0);
    x.putImageData(proc(x.getImageData(0,0,c.width,c.height),col,tol,soft),0,0);
    return{c,d:f.d};
  });
  L.thumb=makeThumb(L.fr[0].c);renderList();renderSideLayers();renderTL();
}
$('abgapply').onclick=()=>{if(!sel||sel.kind!=='image')return;snap();applyBgToLayer(sel);toast('Color de fondo quitado')};
$('abgrest').onclick=()=>{
  if(!sel||sel.kind!=='image')return;
  snap();sel.fr=sel.origFr.map(x=>({c:x.c,d:x.d}));sel.aiDone=false;
  sel.thumb=makeThumb(sel.fr[0].c);initLayerBgUI();renderList();renderSideLayers();renderTL();toast('Imagen original restaurada');
};

let aiP=null,aiBusy=false;
function setP(v,t){$('lfl').style.width=v+'%';$('lpc').textContent=Math.round(v)+'%';if(t)$('lbl').textContent=t}
function fakeP(a,b,ms){clearInterval(aiP);const t0=performance.now();aiP=setInterval(()=>{const p=Math.min(1,(performance.now()-t0)/ms);setP(a+(b-a)*(1-(1-p)**3))},60)}
let rmbg=null;
async function getRmbg(){if(!rmbg){const m=await import('https://esm.sh/@imgly/background-removal@1.5.8?deps=onnxruntime-web@1.21.0-dev.20250114-228dd16893');rmbg=m.removeBackground}return rmbg}
$('layer_ai').onclick=async()=>{
  if(!sel||sel.kind!=='image'||aiBusy)return;
  aiBusy=true;$('layer_ai').disabled=true;$('lbar').style.display='block';setP(5,'Descargando modelo IA (~40 MB)...');fakeP(5,55,9000);
  try{
    const fn=await getRmbg();clearInterval(aiP);snap();
    const out=[];
    for(let i=0;i<sel.fr.length;i++){
      setP(55+i/sel.fr.length*40,`Procesando fotograma ${i+1}/${sel.fr.length}...`);
      const blob=await new Promise(r=>sel.fr[i].c.toBlob(r,'image/png'));
      const res=await fn(blob,{output:{format:'image/png'}}),bmp=await createImageBitmap(res);
      const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;
      c.getContext('2d').drawImage(bmp,0,0);out.push({c,d:sel.fr[i].d});
    }
    sel.fr=out;sel.aiDone=true;sel.thumb=makeThumb(out[0].c);
    setP(100,'¡Fondo eliminado!');renderList();renderSideLayers();renderTL();initLayerBgUI();
    setTimeout(()=>{$('lbar').style.display='none'},700);
  }catch(e){clearInterval(aiP);$('lbl').textContent='Error IA: '+e.message}
  aiBusy=false;
};

$('around').onpointerdown=()=>snap();
$('around').oninput=e=>{if(!sel)return;sel.rd=+e.target.value;$('aroundv').textContent=sel.rd+'%'};
$('aopac').onpointerdown=()=>snap();
$('aopac').oninput=e=>{
  const v=+e.target.value;$('aopacv').textContent=v+'%';
  if(selSet.length>1)selSet.forEach(L=>{if(!L.locked)L.op=v});
  else if(sel)sel.op=v;
};

function renderPosPanel(){
  const box=$('pos_ctrl');
  const multi=selSet.length>1;
  if(!sel&&!multi){box.innerHTML='';return}
  if(posMode==='fh'||posMode==='fv')posMode='sc';
  const flipTargets=multi?selSet:[sel];
  $('postabs').querySelectorAll('.ptab').forEach(b=>{
    const pm=b.dataset.pm;
    if(pm==='fh'||pm==='fv')b.classList.toggle('on',flipTargets.length>0&&flipTargets.every(L=>L&&L[pm]));
    else b.classList.toggle('on',pm===posMode);
  });
  if(posMode==='rot'){
    const val=multi?0:sel.rot;
    box.innerHTML=`<div class="row"><label>${multi?'Rotar lote':'Ángulo'}</label><input type="range" id="pr_r" min="-180" max="180" value="${val}"><div class="valbox" id="pr_rv">${val}°</div></div>`;
    let prev=val;
    $('pr_r').onpointerdown=()=>{snap();prev=+$('pr_r').value};
    $('pr_r').oninput=e=>{
      const v=+e.target.value;$('pr_rv').textContent=v+'°';
      if(multi){rotateGroup(v-prev);prev=v}else sel.rot=v;
    };
  }else if(posMode==='sc'){
    const val=multi?100:sel.sc;
    box.innerHTML=`<div class="row"><label>${multi?'Escalar lote':'Tamaño'}</label><input type="range" id="pr_s" min="10" max="500" value="${val}"><div class="valbox" id="pr_sv">${val}%</div></div>`;
    let prev=val;
    $('pr_s').onpointerdown=()=>{snap();prev=+$('pr_s').value};
    $('pr_s').oninput=e=>{
      const v=+e.target.value;$('pr_sv').textContent=v+'%';
      if(multi){scaleGroup(v/prev);prev=v}else sel.sc=v;
    };
  }else if(posMode==='mv'){
    box.innerHTML=`<div class="nudge-pad">
      <button data-dx="-5" data-dy="0">←</button><button data-dx="5" data-dy="0">→</button>
      <button data-dx="0" data-dy="-5">↑</button><button data-dx="0" data-dy="5">↓</button></div>`;
    box.querySelectorAll('button').forEach(b=>b.onclick=()=>{
      snap();
      const targets=multi?selSet:[sel];
      targets.forEach(L=>{if(!L.locked){L.x+=+b.dataset.dx;L.y+=+b.dataset.dy}});
    });
  }
}
function rotateGroup(dDeg){
  const list=selSet.filter(L=>L&&L.vis&&!L.locked);if(!list.length)return;
  const mb=getMultiBounds(list);const rad=dDeg*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  list.forEach(L=>{
    const dx=L.x-mb.cx,dy=L.y-mb.cy;
    L.x=mb.cx+dx*cos-dy*sin;L.y=mb.cy+dx*sin+dy*cos;
    L.rot=((L.rot+dDeg+540)%360)-180;
  });
}
function scaleGroup(factor){
  const list=selSet.filter(L=>L&&L.vis&&!L.locked);if(!list.length)return;
  const mb=getMultiBounds(list);
  list.forEach(L=>{
    L.x=mb.cx+(L.x-mb.cx)*factor;
    L.y=mb.cy+(L.y-mb.cy)*factor;
    L.sc=clamp(Math.round(L.sc*factor),5,800);
  });
}
$('postabs').onclick=e=>{
  const b=e.target.closest('.ptab');if(!b)return;
  const pm=b.dataset.pm;
  if(pm==='fh'||pm==='fv'){
    const targets=(selSet.length>1?selSet:[sel]).filter(L=>L&&!L.locked);
    if(targets.length){snap();targets.forEach(L=>{L[pm]=!L[pm]})}
    renderPosPanel();return;
  }
  posMode=pm;renderPosPanel();
};

/* AJUSTE 6: Animaciones y reproducción desde el punto actual de la línea de tiempo */
const FX_IN=[
  ['none','Ninguno'],['zoom','Aumento'],['bounce','Bounce'],['down','Caída'],
  ['left','Deslizamiento'],['right','Desplazamiento'],['pop','Emergente'],['fade','Fundido'],
  ['circle','Giro'],['blink','Parpadeo'],['up','Rebote'],['reduce','Reducción'],
  ['rise','Subida'],['shake','Temblor'],['sway','Voltereta']
];
const FX_LP=[
  ['none','Ninguno'],['pulse','Pulso'],['wobble','Tambaleo'],['breeze','Brisa'],
  ['float','Flotar'],['spin','Girar'],['shake','Temblor'],['bounce','Rebote'],
  ['wave','Onda'],['blink','Parpadeo'],['sway','Vaivén'],['yoyo','Yoyó']
];
const FX_OUT=[
  ['none','Ninguno'],['zoom','Reducir'],['fade','Desvanecer'],['up','Subir'],
  ['down','Bajar'],['left','Izquierda'],['right','Derecha'],['circle','Giro'],
  ['blink','Parpadeo'],['pop','Encoger']
];
const EASE_LIST=[['out','Suave'],['linear','Lineal'],['back','Rebote'],['energetic','Enérgica'],['elastic','Elástica']];

function fxSVG(id){
  if(id==='none')return'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="6" y1="18" x2="18" y2="6"/></svg>';
  return'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor" fill-opacity=".22"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>';
}

/* Vista previa: recorre la línea de tiempo real (mismo cálculo que la reproducción) y al terminar regresa al punto original */
function previewRange(L,tab,rt){
  const e=.001;let a,b;
  if(tab==='in'){a=L.st;b=L.st+Math.max(.1,L.inD||.6)+.3}
  else if(tab==='out'){b=L.en;a=b-(Math.max(.1,L.outD||.6)+.3)}
  else{a=(rt>=L.st&&rt<L.en)?rt:L.st;b=a+clamp(2/(L.lpS||1),1,3);a=Math.min(a,Math.max(L.st,L.en-e-1))}
  b=Math.min(b,L.en-e);a=Math.max(L.st,Math.min(a,b-e));
  return[a,b];
}
function triggerAnimPreview(L,tab,fxId){
  if(!L||!fxId||fxId==='none'){
    if(animPreview){tm=animPreview.restoreT;animPreview=null}
    return;
  }
  setPlaying(false);
  const restoreT=animPreview?animPreview.restoreT:tm;
  animPreview={L,tab,restoreT,startTs:performance.now()};
}

function renderAnimPanel(){_renderAnimPanelFor(sel||tlSel)}
function _renderAnimPanelFor(sel){ /* "sel" local = objeto seleccionado o clip seleccionado desde la línea de tiempo */
  if(!sel)return;
  const box=$('aprops');
  $('shback').classList.toggle('hid',!animEdit);
  $('shtitle').textContent=animEdit?'Editar animación':'Animación';

  if(animEdit){
    const isLp=animTab==='lp',isIn=animTab==='in';
    const curD=isIn?sel.inD:sel.outD,curE=isIn?sel.inE:sel.outE;
    let ctrl='';
    if(isLp){
      if(animEditSub==='spd')ctrl=`<div class="row"><label>Velocidad</label><input type="range" id="ae_spd" min="0.2" max="4" step="0.1" value="${sel.lpS}"><div class="valbox" id="ae_spdv">${sel.lpS}x</div></div>`;
      else ctrl=`<div class="row"><label>Intensidad</label><input type="range" id="ae_int" min="10" max="100" value="${sel.lpI}"><div class="valbox" id="ae_intv">${sel.lpI}%</div></div>`;
      box.innerHTML=ctrl+`<div class="edit-subtabs">
        <button class="${animEditSub==='spd'?'on':''}" data-es="spd"><span class="eico"><svg viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></span>Velocidad</button>
        <button class="${animEditSub==='int'?'on':''}" data-es="int"><span class="eico"><svg viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2"/></svg></span>Intensidad</button></div>`;
      box.querySelectorAll('[data-es]').forEach(b=>b.onclick=()=>{animEditSub=b.dataset.es;renderAnimPanel()});
      if($('ae_spd')){$('ae_spd').onpointerdown=()=>snap();$('ae_spd').oninput=e=>{sel.lpS=+e.target.value;$('ae_spdv').textContent=sel.lpS+'x';triggerAnimPreview(sel,'lp',sel.lpT)}}
      if($('ae_int')){$('ae_int').onpointerdown=()=>snap();$('ae_int').oninput=e=>{sel.lpI=+e.target.value;$('ae_intv').textContent=sel.lpI+'%';triggerAnimPreview(sel,'lp',sel.lpT)}}
    }else{
      if(animEditSub==='dur')ctrl=`<div class="row"><label>Duración</label><input type="range" id="ae_dur" min="0.2" max="3" step="0.1" value="${curD}"><div class="valbox" id="ae_durv">${curD}s</div></div>`;
      else ctrl=`<div class="pers-pills">${EASE_LIST.map(([v,l])=>`<button class="${curE===v?'on':''}" data-ez="${v}">${l}</button>`).join('')}</div>`;
      box.innerHTML=ctrl+`<div class="edit-subtabs">
        <button class="${animEditSub==='dur'?'on':''}" data-es="dur"><span class="eico"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/></svg></span>Duración</button>
        <button class="${animEditSub==='pers'?'on':''}" data-es="pers"><span class="eico"><svg viewBox="0 0 24 24"><path d="M3 17c5 0 5-10 10-10s5 10 8 10"/></svg></span>Personalidad</button></div>`;
      box.querySelectorAll('[data-es]').forEach(b=>b.onclick=()=>{animEditSub=b.dataset.es;renderAnimPanel()});
      if($('ae_dur')){$('ae_dur').onpointerdown=()=>snap();$('ae_dur').oninput=e=>{const v=+e.target.value;if(isIn)sel.inD=v;else sel.outD=v;$('ae_durv').textContent=v+'s';triggerAnimPreview(sel,animTab,isIn?sel.inT:sel.outT)}}
      box.querySelectorAll('[data-ez]').forEach(b=>b.onclick=()=>{snap();if(isIn)sel.inE=b.dataset.ez;else sel.outE=b.dataset.ez;renderAnimPanel();triggerAnimPreview(sel,animTab,isIn?sel.inT:sel.outT)});
    }
    return;
  }

  const list=animTab==='in'?FX_IN:animTab==='lp'?FX_LP:FX_OUT;
  const cur=animTab==='in'?sel.inT:animTab==='lp'?sel.lpT:sel.outT;
  const prevGrid=box.querySelector('.fx-grid');
  const savedScroll=prevGrid?prevGrid.scrollLeft:0;

  box.innerHTML=`
    <div class="fx-grid" id="anim_fx_carousel">${list.map(([v,l])=>`
      <button class="fx-card ${cur===v?'on':''}" data-fx="${v}">
        <span class="fx-ico">${fxSVG(v)}
          <span class="fx-gear"><svg viewBox="0 0 24 24"><line x1="4" y1="8" x2="20" y2="8"/><circle cx="9" cy="8" r="2"/><line x1="4" y1="16" x2="20" y2="16"/><circle cx="15" cy="16" r="2"/></svg></span>
        </span><span>${l}</span>
      </button>`).join('')}
    </div>
    <div class="anim-tabs">
      <button class="${animTab==='in'?'on':''}" data-at="in">Entrada</button>
      <button class="${animTab==='lp'?'on':''}" data-at="lp">Bucle</button>
      <button class="${animTab==='out'?'on':''}" data-at="out">Salida</button>
    </div>`;

  const newGrid=$('anim_fx_carousel');
  if(newGrid&&savedScroll>0)newGrid.scrollLeft=savedScroll;

  box.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{
    const v=b.dataset.fx;
    const keepScroll=$('anim_fx_carousel')?$('anim_fx_carousel').scrollLeft:0;
    if(cur===v&&v!=='none'){animEdit=true;animEditSub=animTab==='lp'?'spd':'dur';renderAnimPanel();return}
    snap();
    if(animTab==='in')sel.inT=v;else if(animTab==='lp')sel.lpT=v;else sel.outT=v;
    renderAnimPanel();
    if($('anim_fx_carousel'))$('anim_fx_carousel').scrollLeft=keepScroll;
    triggerAnimPreview(sel,animTab,v);
  });
  box.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{animTab=b.dataset.at;animEdit=false;renderAnimPanel()});
}

/* AJUSTE 6: Efectos adicionales de entrada (reduce, rise, blink) y salida (blink, pop) */
const _origFx=fx;
fx=function(t,p){
  const q=1-p;
  if(t==='reduce')return[0,0,1.45-.45*p,0,Math.min(1,p*2.5)];
  if(t==='rise')return[0,q*H*.22,1,0,p];
  if(t==='blink')return[0,0,1,0,p>=1?1:clamp(.5-1.5*Math.cos(clamp(p,0,1)*Math.PI*5),0,1)];
  return _origFx(t,p);
};
const _origRenderSingleLayer=renderSingleLayer;
renderSingleLayer=function(L,ctx,t){
  if(!L.vis||t<L.st||t>=L.en)return;
  if(L.outT==='blink'||L.outT==='pop'){
    const rem=clamp((L.en-t)/Math.max(.05,L.outD||.6),0,1);
    if(rem<1){
      const origOutT=L.outT,origOp=L.op,origSc=L.sc;
      const e=(EASE[L.outE]||EASE.out)(rem);
      L.outT='none';
      if(origOutT==='blink'){
        const flk=e<=0?0:(Math.sin((1-e)*Math.PI*6)>0?e:e*.15);
        L.op=origOp*clamp(flk,0,1);
      }else if(origOutT==='pop'){
        const p=1-e;
        const scF=p<.3?1+(p/.3)*.12:1.12*((1-p)/.7);
        L.sc=origSc*Math.max(0,scF);
        L.op=origOp*clamp(e*1.4,0,1);
      }
      _origRenderSingleLayer(L,ctx,t);
      L.outT=origOutT;L.op=origOp;L.sc=origSc;
      return;
    }
  }
  _origRenderSingleLayer(L,ctx,t);
};

/* Geometría y handles */
function geo(L){
  const k=L.sc/100;
  const[wx,wy]=getWorldCenter(L);
  if(L.kind==='text')measureTextLayer(L);
  if(L.kind==='text'||L.kind==='shape'||L.kind==='group'){
    const hw=L.w*k/2,hh=L.h*k/2,rad=L.rot*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
    const pt=(x,y)=>[wx+x*cos-y*sin,wy+x*sin+y*cos];
    return{cx:wx,cy:wy,pts:[pt(-hw,-hh),pt(hw,-hh),pt(hw,hh),pt(-hw,hh)],rad,k};
  }
  const cl=(L.cl||0)*L.w,cr=(L.cr||0)*L.w,ct=(L.ct||0)*L.h,cb=(L.cb||0)*L.h;
  const ox=(-L.w/2+cl+(L.w-cl-cr)/2)*k,oy=(-L.h/2+ct+(L.h-ct-cb)/2)*k;
  const hw=(L.w-cl-cr)*k/2,hh=(L.h-ct-cb)*k/2,rad=L.rot*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  const cx=wx+ox*cos-oy*sin,cy=wy+ox*sin+oy*cos;
  const pt=(x,y)=>[cx+x*cos-y*sin,cy+x*sin+y*cos];
  return{cx,cy,pts:[pt(-hw,-hh),pt(hw,-hh),pt(hw,hh),pt(-hw,hh)],rad,k};
}
const c2o=([x,y])=>{
  const wr=$('stagewrap').getBoundingClientRect(),cr=ac.getBoundingClientRect();
  return[(cr.left-wr.left)+x/W*cr.width,(cr.top-wr.top)+y/H*cr.height];
};
const e2c=e=>{
  const r=ac.getBoundingClientRect();
  return[(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H];
};
/* Control de rotación: arriba del objeto, a distancia fija en píxeles de pantalla (no estorba el recorte).
   Si ahí quedaría fuera del área de trabajo, pasa abajo (con la misma separación) o, si el objeto
   ocupa toda el área, por dentro del borde superior, para que siempre se pueda tocar. */
const ROT_GAP=42;
function rotHandle(top,bot,rad=0){
  let ux=top[0]-bot[0],uy=top[1]-bot[1];
  const len=Math.hypot(ux,uy);
  if(len<.001){ux=Math.sin(rad);uy=-Math.cos(rad)}else{ux/=len;uy/=len}
  const wr=$('stagewrap').getBoundingClientRect();
  const blocked=['multibar','zpill'].map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height);
  const fits=(x,y)=>x>=14&&y>=14&&x<=wr.width-14&&y<=wr.height-14&&
    !blocked.some(r=>x+wr.left>r.left-10&&x+wr.left<r.right+10&&y+wr.top>r.top-10&&y+wr.top<r.bottom+10);
  const opts=[[top,1],[bot,-1],[top,-1]].map(([a,d])=>({x:a[0]+ux*ROT_GAP*d,y:a[1]+uy*ROT_GAP*d,sx:a[0],sy:a[1]}));
  const found=opts.find(o=>fits(o.x,o.y));if(found)return found;
  const o=opts[0]; /* objeto mucho mayor que el área visible: el control se queda dentro de ella */
  return{x:clamp(o.x,22,wr.width-22),y:clamp(o.y,48,wr.height-60),sx:o.sx,sy:o.sy};
}
const edgeMid=(p,a,b)=>[(p[a][0]+p[b][0])/2,(p[a][1]+p[b][1])/2];
const objRotHandle=g=>{const p=g.pts.map(c2o);return rotHandle(edgeMid(p,0,1),edgeMid(p,2,3),g.rad)};
const multiRotHandle=mb=>rotHandle(c2o([mb.cx,mb.minY]),c2o([mb.cx,mb.maxY]));

/* ===== Detección de clics: manda el objeto que está visualmente delante ===== */
const _hitC=document.createElement('canvas');_hitC.width=_hitC.height=8;
const _hitX=_hitC.getContext('2d',{willReadFrequently:true});
/* ¿Hay contenido visible del objeto en (px,py)? (cx,cy) es su centro en el mismo sistema de coordenadas */
function hitContent(L,px,py,cx,cy,parentK){
  const k=L.sc/100;if(!k)return false;
  const rad=-L.rot*Math.PI/180,dx=px-cx,dy=py-cy;
  let lx=(dx*Math.cos(rad)-dy*Math.sin(rad))/k,ly=(dx*Math.sin(rad)+dy*Math.cos(rad))/k;
  const scr=Math.max(.01,ac.getBoundingClientRect().width/W*parentK*k); /* px de pantalla por unidad local */
  if(L.kind==='group'){
    return(L.children||[]).some(ch=>ch.vis&&tm>=ch.st&&tm<ch.en&&ptIn(lx,ly,localPts(ch))&&hitContent(ch,lx,ly,ch.x,ch.y,parentK*k));
  }
  if(L.fh)lx=-lx;if(L.fv)ly=-ly;
  if(L.kind==='shape'){
    _hitX.save();_hitX.setTransform(1,0,0,1,0,0);
    traceShapePath(_hitX,L);
    const filled=L.shape!=='line'&&L.col&&L.col!=='transparent'&&(L.fillAlpha===undefined||L.fillAlpha>0);
    _hitX.lineWidth=Math.max(L.bwidth||0,16/scr);
    const ok=(filled&&_hitX.isPointInPath(lx,ly))||_hitX.isPointInStroke(lx,ly);
    _hitX.restore();return ok;
  }
  if(L.kind==='image'){
    const img=frameAt(L,Math.max(0,tm-L.st)+(L.toff||0)),r=Math.max(1,5/scr);
    _hitX.clearRect(0,0,8,8);
    _hitX.drawImage(img,lx+L.w/2-r,ly+L.h/2-r,r*2,r*2,0,0,8,8);
    const d=_hitX.getImageData(0,0,8,8).data;
    for(let i=3;i<d.length;i+=4)if(d[i]>10)return true;
    return false;
  }
  return true; /* texto: toda su caja */
}
/* Caja de un hijo en coordenadas locales de su grupo */
function localPts(L){
  const k=L.sc/100,rad=L.rot*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  let x0=-L.w/2,x1=L.w/2,y0=-L.h/2,y1=L.h/2;
  if(L.kind==='image'){x0+=(L.cl||0)*L.w;x1-=(L.cr||0)*L.w;y0+=(L.ct||0)*L.h;y1-=(L.cb||0)*L.h}
  return[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>[L.x+(x*cos-y*sin)*k,L.y+(x*sin+y*cos)*k]);
}
/* Objeto de más arriba bajo el punto. Las zonas transparentes dejan pasar el clic al de atrás;
   si detrás no hay nada, se selecciona igualmente por su caja. */
function topLayerAt(pool,px,py){
  let boxOnly=null;
  for(let i=pool.length-1;i>=0;i--){
    const L=pool[i];if(!L.vis||L.locked||tm<L.st||tm>=L.en)continue;
    if(!ptIn(px,py,geo(L).pts))continue;
    const[wx,wy]=getWorldCenter(L);
    if(hitContent(L,px,py,wx,wy,1))return L;
    if(!boxOnly)boxOnly=L;
  }
  return boxOnly;
}
function ptIn(px,py,pts){
  let inside=false;
  for(let i=0,j=3;i<4;j=i++){
    const[xi,yi]=pts[i],[xj,yj]=pts[j];
    if(((yi>py)!==(yj>py))&&(px<(xj-xi)*(py-yi)/(yj-yi)+xi))inside=!inside;
  }
  return inside;
}
function hit(px,py){
  const pool=activeGroup?(activeGroup.children||[]):layers;
  if(selSet.length>1){
    const mb=getMultiBounds();
    if(mb){
      const[pxo,pyo]=c2o([px,py]),rh=multiRotHandle(mb);
      if(Math.hypot(pxo-rh.x,pyo-rh.y)<20)return{multi:true,m:'mrot'};
      const corners=[[mb.minX,mb.minY],[mb.maxX,mb.minY],[mb.maxX,mb.maxY],[mb.minX,mb.maxY]];
      for(let c=0;c<4;c++){
        const[cxo,cyo]=c2o(corners[c]);
        if(Math.hypot(pxo-cxo,pyo-cyo)<18)return{multi:true,m:'msc',c};
      }
      if(px>=mb.minX&&px<=mb.maxX&&py>=mb.minY&&py<=mb.maxY){
        const top=topLayerAt(pool,px,py);
        return(!top||selSet.includes(top))?{multi:true,m:'mmv'}:{L:top,m:'mv'};
      }
    }
  }
  const act=sel&&pool.includes(sel)&&sel.vis&&!sel.locked&&tm>=sel.st&&tm<sel.en;
  /* 1) Controles del objeto seleccionado (se dibujan por encima de todo) */
  if(act&&!multiMode&&selSet.length<2){
    const g=geo(sel),s=ac.getBoundingClientRect().width/W;
    const[pxo,pyo]=c2o([px,py]),rh=objRotHandle(g);
    if(Math.hypot(pxo-rh.x,pyo-rh.y)<20)return{L:sel,m:'rot'};
    for(let c=0;c<4;c++)if(Math.hypot(px-g.pts[c][0],py-g.pts[c][1])*s<18)return{L:sel,m:'sc',c};
    const isTextOrShape=sel.kind==='text'||sel.kind==='shape';
    const isCropKind=sel.kind==='image'||isTextOrShape;
    if(isCropKind){
      for(let e=0;e<4;e++){
        const p1=g.pts[e],p2=g.pts[(e+1)%4];
        const mx=(p1[0]+p2[0])/2,my=(p1[1]+p2[1])/2;
        if(Math.hypot(px-mx,py-my)*s<16)return{L:sel,m:isTextOrShape?'sresize':'crop',e};
      }
    }
  }
  /* 2) Objetos, de adelante hacia atrás */
  const top=topLayerAt(pool,px,py);
  return top?{L:top,m:'mv'}:null;
}

/* Imán inteligente y guías de distribución */
function applySmartSnap(L,rawX,rawY){
  const g=geo(L);
  const xs=g.pts.map(p=>p[0]),ys=g.pts.map(p=>p[1]);
  const hw=(Math.max(...xs)-Math.min(...xs))/2,hh=(Math.max(...ys)-Math.min(...ys))/2;
  const tol=7;
  let sx=rawX,sy=rawY,gx=[],gy=[],gaps=[];

  const candsX=[0,W/2,W],candsY=[0,H/2,H];
  const others=[];
  layers.forEach(O=>{
    if(O===L||!O.vis||tm<O.st||tm>=O.en)return;
    const og=geo(O);
    const oxs=og.pts.map(p=>p[0]),oys=og.pts.map(p=>p[1]);
    const minX=Math.min(...oxs),maxX=Math.max(...oxs),minY=Math.min(...oys),maxY=Math.max(...oys);
    candsX.push(minX,og.cx,maxX);
    candsY.push(minY,og.cy,maxY);
    others.push({minX,maxX,minY,maxY,cx:og.cx,cy:og.cy});
  });

  let bestDx=tol+1,snapX=null;
  [[-hw,rawX-hw],[0,rawX],[hw,rawX+hw]].forEach(([off,pos])=>{
    candsX.forEach(tx=>{
      const d=tx-pos;
      if(Math.abs(d)<Math.abs(bestDx)){bestDx=d;snapX=tx;sx=tx-off}
    });
  });
  if(snapX!==null)gx.push(snapX);

  let bestDy=tol+1,snapY=null;
  [[-hh,rawY-hh],[0,rawY],[hh,rawY+hh]].forEach(([off,pos])=>{
    candsY.forEach(ty=>{
      const d=ty-pos;
      if(Math.abs(d)<Math.abs(bestDy)){bestDy=d;snapY=ty;sy=ty-off}
    });
  });
  if(snapY!==null)gy.push(snapY);

  if(others.length>=2){
    const sX=[...others].sort((a,b)=>a.minX-b.minX);
    for(let i=0;i<sX.length-1;i++){
      const A=sX[i],B=sX[i+1],gap=B.minX-A.maxX;
      if(gap>4){
        const rightTarget=B.maxX+gap+hw;
        if(Math.abs(sx-rightTarget)<tol){
          sx=rightTarget;
          gaps.push({dir:'h',x1:A.maxX,x2:B.minX,y:(A.cy+B.cy)/2},{dir:'h',x1:B.maxX,x2:sx-hw,y:(B.cy+sy)/2});
        }
        const leftTarget=A.minX-gap-hw;
        if(Math.abs(sx-leftTarget)<tol){
          sx=leftTarget;
          gaps.push({dir:'h',x1:sx+hw,x2:A.minX,y:(A.cy+sy)/2},{dir:'h',x1:A.maxX,x2:B.minX,y:(A.cy+B.cy)/2});
        }
        const midTarget=(A.maxX+B.minX)/2;
        if(Math.abs((sx-hw-A.maxX)-(B.minX-(sx+hw)))<tol&&sx-hw>A.maxX&&sx+hw<B.minX){
          sx=midTarget;
          gaps.push({dir:'h',x1:A.maxX,x2:sx-hw,y:sy},{dir:'h',x1:sx+hw,x2:B.minX,y:sy});
        }
      }
    }
    const sY=[...others].sort((a,b)=>a.minY-b.minY);
    for(let i=0;i<sY.length-1;i++){
      const A=sY[i],B=sY[i+1],gap=B.minY-A.maxY;
      if(gap>4){
        const botTarget=B.maxY+gap+hh;
        if(Math.abs(sy-botTarget)<tol){
          sy=botTarget;
          gaps.push({dir:'v',y1:A.maxY,y2:B.minY,x:(A.cx+B.cx)/2},{dir:'v',y1:B.maxY,y2:sy-hh,x:(B.cx+sx)/2});
        }
        const topTarget=A.minY-gap-hh;
        if(Math.abs(sy-topTarget)<tol){
          sy=topTarget;
          gaps.push({dir:'v',y1:sy+hh,y2:A.minY,x:(A.cx+sx)/2},{dir:'v',y1:A.maxY,y2:B.minY,x:(A.cx+B.cx)/2});
        }
        const midTarget=(A.maxY+B.minY)/2;
        if(Math.abs((sy-hh-A.maxY)-(B.minY-(sy+hh)))<tol&&sy-hh>A.maxY&&sy+hh<B.minY){
          sy=midTarget;
          gaps.push({dir:'v',y1:A.maxY,y2:sy-hh,x:sx},{dir:'v',y1:sy+hh,y2:B.minY,x:sx});
        }
      }
    }
  }
  snapGuides={x:gx,y:gy,gaps};
  return[sx,sy];
}

function drawSel(){
  const wr=$('stagewrap').getBoundingClientRect();
  if(ov.width!==Math.round(wr.width)||ov.height!==Math.round(wr.height)){
    ov.width=Math.round(wr.width);ov.height=Math.round(wr.height);
  }
  ox.clearRect(0,0,ov.width,ov.height);

  if(snapGuides.x.length||snapGuides.y.length||snapGuides.gaps.length){
    ox.save();
    ox.strokeStyle='#ec4899';ox.lineWidth=1.4;ox.setLineDash([4,4]);
    snapGuides.x.forEach(x=>{const[oxx]=c2o([x,0]);ox.beginPath();ox.moveTo(oxx,0);ox.lineTo(oxx,ov.height);ox.stroke()});
    snapGuides.y.forEach(y=>{const[,oyy]=c2o([0,y]);ox.beginPath();ox.moveTo(0,oyy);ox.lineTo(ov.width,oyy);ox.stroke()});
    ox.setLineDash([]);
    snapGuides.gaps.forEach(gp=>{
      if(gp.dir==='h'){
        const[x1,y]=c2o([gp.x1,gp.y]),[x2]=c2o([gp.x2,gp.y]);
        ox.beginPath();ox.moveTo(x1,y);ox.lineTo(x2,y);
        ox.moveTo(x1,y-5);ox.lineTo(x1,y+5);ox.moveTo(x2,y-5);ox.lineTo(x2,y+5);ox.stroke();
      }else{
        const[x,y1]=c2o([gp.x,gp.y1]),[,y2]=c2o([gp.x,gp.y2]);
        ox.beginPath();ox.moveTo(x,y1);ox.lineTo(x,y2);
        ox.moveTo(x-5,y1);ox.lineTo(x+5,y1);ox.moveTo(x-5,y2);ox.lineTo(x+5,y2);ox.stroke();
      }
    });
    ox.restore();
  }

  if(activeGroup&&activeGroup.vis){
    const gg=geo(activeGroup);
    const gpts=gg.pts.map(c2o);
    ox.save();
    ox.strokeStyle='#ec4899';ox.lineWidth=1.5;ox.setLineDash([5,4]);
    ox.beginPath();gpts.forEach((p,i)=>i?ox.lineTo(p[0],p[1]):ox.moveTo(p[0],p[1]));ox.closePath();ox.stroke();
    ox.restore();
  }

  if(selSet.length>1){
    const mb=getMultiBounds();if(!mb)return;
    selSet.forEach(L=>{
      if(!L.vis)return;
      const pts=geo(L).pts.map(c2o);
      ox.save();ox.strokeStyle='#a78bfa';ox.lineWidth=1.5;ox.setLineDash([4,3]);
      ox.beginPath();pts.forEach((p,i)=>i?ox.lineTo(p[0],p[1]):ox.moveTo(p[0],p[1]));ox.closePath();ox.stroke();
      ox.restore();
    });
    const[x1,y1]=c2o([mb.minX,mb.minY]),[x2,y2]=c2o([mb.maxX,mb.maxY]);
    const bw=x2-x1,bh=y2-y1;
    ox.save();
    ox.strokeStyle='#7c3aed';ox.lineWidth=2.2;
    ox.strokeRect(x1,y1,bw,bh);
    ox.fillStyle='#fff';ox.strokeStyle='#7c3aed';ox.lineWidth=2.2;
    [[x1,y1],[x2,y1],[x2,y2],[x1,y2]].forEach(([cx,cy])=>{
      ox.beginPath();ox.arc(cx,cy,6.5,0,Math.PI*2);ox.fill();ox.stroke();
    });
    const rh=multiRotHandle(mb),rx=rh.x,ry=rh.y;
    ox.beginPath();ox.moveTo(rh.sx,rh.sy);ox.lineTo(rx,ry);ox.stroke();
    ox.fillStyle='#2563eb';ox.beginPath();ox.arc(rx,ry,13,0,Math.PI*2);ox.fill();
    ox.strokeStyle='#fff';ox.lineWidth=2;
    ox.beginPath();ox.arc(rx,ry,5.5,0,Math.PI*1.5);ox.stroke();
    ox.beginPath();ox.moveTo(rx+3.5,ry-6.5);ox.lineTo(rx+6.5,ry-4);ox.lineTo(rx+3,ry-2);ox.stroke();
    ox.restore();
    return;
  }

  const pool=activeGroup?(activeGroup.children||[]):layers;
  if(!sel||!pool.includes(sel)||!sel.vis||sel.locked||tm<sel.st||tm>=sel.en)return;
  const g=geo(sel),pts=g.pts.map(c2o),rh=objRotHandle(g),rp=[rh.x,rh.y];
  ox.save();
  ox.strokeStyle='#7c3aed';ox.lineWidth=2;
  ox.beginPath();pts.forEach((p,i)=>i?ox.lineTo(p[0],p[1]):ox.moveTo(p[0],p[1]));ox.closePath();ox.stroke();

  if(sel.kind==='image'||sel.kind==='text'||sel.kind==='shape'){
    ox.fillStyle='#fff';ox.strokeStyle='#7c3aed';ox.lineWidth=2;
    for(let e=0;e<4;e++){
      const p1=pts[e],p2=pts[(e+1)%4],mx=(p1[0]+p2[0])/2,my=(p1[1]+p2[1])/2;
      const ang=Math.atan2(p2[1]-p1[1],p2[0]-p1[0]);
      ox.save();ox.translate(mx,my);ox.rotate(ang);
      ox.beginPath();
      if(ox.roundRect)ox.roundRect(-8,-3,16,6,3);else ox.rect(-8,-3,16,6);
      ox.fill();ox.stroke();ox.restore();
    }
  }

  ox.fillStyle='#fff';ox.strokeStyle='#7c3aed';ox.lineWidth=2.2;
  pts.forEach(p=>{ox.beginPath();ox.arc(p[0],p[1],6.5,0,Math.PI*2);ox.fill();ox.stroke()});
  ox.beginPath();ox.moveTo(rh.sx,rh.sy);ox.lineTo(rp[0],rp[1]);ox.stroke();
  ox.fillStyle='#2563eb';ox.beginPath();ox.arc(rp[0],rp[1],13,0,Math.PI*2);ox.fill();
  ox.strokeStyle='#fff';ox.lineWidth=2;
  ox.beginPath();ox.arc(rp[0],rp[1],5.5,0,Math.PI*1.5);ox.stroke();
  ox.beginPath();ox.moveTo(rp[0]+3.5,rp[1]-6.5);ox.lineTo(rp[0]+6.5,rp[1]-4);ox.lineTo(rp[0]+3,rp[1]-2);ox.stroke();
  ox.restore();
}

function ctxTop(minY,maxY,cx,rh){
  let occTop=minY,occBot=maxY,hx=0,hy=0;
  if(rh){const wr=$('stagewrap').getBoundingClientRect();hx=wr.left+rh.x;hy=wr.top+rh.y;occTop=Math.min(minY,hy-6);occBot=Math.max(maxY,hy+6)}
  let top=occTop-54>56?occTop-54:Math.min(innerHeight-230,Math.max(maxY+30,occBot+16));
  top=Math.max(56,top);
  const half=($('ctxpill').offsetWidth||200)/2,x=clamp(cx,110,innerWidth-110);
  if(rh&&Math.abs(hx-x)<half+14&&top<hy+16&&top+44>hy-16)top=hy+22+44<innerHeight-180?hy+22:Math.max(56,hy-66);
  return top;
}
function clearLongPress(){
  if(lpTimer){clearTimeout(lpTimer);lpTimer=null}
  lpStart=null;
}
function hidePastePop(){
  if(pastePop){pastePop=null;placeCtx()}
}
function hasClip(){return Array.isArray(clip)&&clip.length>0}
function pasteFromClip(targetPt){
  if(!hasClip())return;
  const pool=activeGroup?(activeGroup.children||layers):layers;
  snap();
  const clones=clip.map(item=>cloneLayer(item));
  if(targetPt){
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    clones.forEach(n=>{
      minX=Math.min(minX,n.x);maxX=Math.max(maxX,n.x);
      minY=Math.min(minY,n.y);maxY=Math.max(maxY,n.y);
    });
    const cx0=(minX+maxX)/2,cy0=(minY+maxY)/2;
    const dx=targetPt[0]-cx0,dy=targetPt[1]-cy0;
    clones.forEach(n=>{n.x=Math.round(n.x+dx);n.y=Math.round(n.y+dy)});
  }else{
    clones.forEach(n=>{n.x+=24;n.y+=24});
  }
  clones.forEach(n=>{
    if(n.kind==='group')n.name=getNextGroupName();
    pool.push(n);
  });
  pastePop=null;
  sel=clones[clones.length-1];
  selSet=clones;
  multiMode=clones.length>1;
  renderAll();
}
function placeCtx(){
  const c=$('ctx'),hasSel=selSet.length>0||!!sel;
  if(!hasSel&&pastePop&&hasClip()&&!drag){
    const r=ac.getBoundingClientRect();
    const sx=r.left+pastePop.cx/W*r.width,sy=r.top+pastePop.cy/H*r.height;
    $('ctxpill').innerHTML=`<button data-c="paste_at" style="color:#7c3aed">Pegar</button>`;
    menuOpen=false;$('ctxmenu').classList.remove('on');
    c.style.display='flex';c.style.transform='translateX(-50%)';
    c.style.left=clamp(sx,60,innerWidth-60)+'px';
    c.style.top=clamp(sy-46,56,innerHeight-180)+'px';
    return;
  }
  if(!hasSel||drag){c.style.display='none';return}
  if(selSet.length>1){
    const mb=getMultiBounds();if(!mb){c.style.display='none';return}
    $('ctxpill').innerHTML=`
      <button data-c="group" style="color:#7c3aed">Agrupar (${selSet.length})</button><span class="sep"></span>
      <button data-c="dup" title="Duplicar">Duplicar</button><span class="sep"></span>
      <button data-c="del" class="danger" title="Eliminar"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg></button>
      <span class="sep"></span><button class="dots" data-c="more" title="Más">•••</button>`;
    const r=ac.getBoundingClientRect();
    const minY=r.top+mb.minY/H*r.height,maxY=r.top+mb.maxY/H*r.height,cx=r.left+mb.cx/W*r.width;
    c.style.display='flex';c.style.transform='translateX(-50%)';
    c.style.left=clamp(cx,110,innerWidth-110)+'px';
    c.style.top=ctxTop(minY,maxY,cx,multiRotHandle(mb))+'px';
    $('m_paste').disabled=!hasClip();$('m_front').disabled=true;$('m_back').disabled=true;
    $('m_rep').style.display='none';
    $('m_group').style.display='flex';
    $('m_ungroup').style.display='none';
    $('m_enter_group').style.display='none';
    $('m_multi').querySelector('span').textContent='Salir de selección';
    return;
  }
  const pool=activeGroup?(activeGroup.children||[]):layers;
  if(!sel||!pool.includes(sel)||!sel.vis||tm<sel.st||tm>=sel.en){c.style.display='none';return}
  const isGrp=sel.kind==='group';
  $('ctxpill').innerHTML=`
    ${isGrp?`<button data-c="enter_group" style="color:#7c3aed">Entrar</button><span class="sep"></span><button data-c="ungroup">Desagrupar</button><span class="sep"></span>`:''}
    <button data-c="dup" title="Duplicar"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/><path d="M14 11v6M11 14h6"/></svg></button><span class="sep"></span>
    <button data-c="del" class="danger" title="Eliminar"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg></button><span class="sep"></span>
    <button data-c="lock" class="${sel.locked?'on':''}" title="Bloquear"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></button><span class="sep"></span>
    <button class="dots" data-c="more" title="Más">•••</button>`;
  const g=geo(sel),r=ac.getBoundingClientRect(),ys=g.pts.map(p=>p[1]);
  const minY=r.top+Math.min(...ys)/H*r.height,maxY=r.top+Math.max(...ys)/H*r.height,cx=r.left+g.cx/W*r.width;
  c.style.display='flex';c.style.transform='translateX(-50%)';
  c.style.left=clamp(cx,110,innerWidth-110)+'px';
  c.style.top=ctxTop(minY,maxY,cx,sel.locked?null:objRotHandle(g))+'px';
  const i=pool.indexOf(sel);
  $('m_paste').disabled=!hasClip();$('m_front').disabled=i===pool.length-1;$('m_back').disabled=i===0;
  $('m_rep').style.display=sel.kind==='image'?'flex':'none';
  $('m_group').style.display='none';
  $('m_ungroup').style.display=isGrp?'flex':'none';
  $('m_enter_group').style.display=isGrp?'flex':'none';
  $('m_multi').querySelector('span').textContent=multiMode?'Salir de selección':'Seleccionar varios';
  $('m_lock').querySelector('span').textContent=sel.locked?'Desbloquear':'Bloquear';
}

$('ctx').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const a=b.dataset.c;
  if(a==='more'){menuOpen=!menuOpen;$('ctxmenu').classList.toggle('on',menuOpen);return}
  menuOpen=false;$('ctxmenu').classList.remove('on');
  if(a==='group'){groupSelectedLayers();return}
  if(a==='ungroup'){ungroupSelected();return}
  if(a==='enter_group'){if(sel&&sel.kind==='group')enterGroup(sel);return}
  if(a==='multi'){
    multiMode=!multiMode;
    if(multiMode&&sel&&!selSet.includes(sel))selSet=[sel];
    if(!multiMode&&sel)selSet=[sel];
    toast(multiMode?'Toca otros objetos para añadirlos':'Selección múltiple desactivada');
    renderAll();return;
  }
  const pool=activeGroup?(activeGroup.children||layers):layers;
  if(a==='paste_at'&&hasClip()){
    pasteFromClip(pastePop?[pastePop.cx,pastePop.cy]:null);return;
  }
  if(a==='paste'&&hasClip()){
    pasteFromClip(null);return;
  }
  if(!sel&&!selSet.length)return;
  if(a==='copy'){
    const targets=selSet.length>1?selSet:[sel];
    clip=targets.filter(Boolean).map(cloneLayer);
    toast(clip.length>1?`Copiados (${clip.length})`:'Copiado');return;
  }
  if(a==='rep'&&sel&&sel.kind==='image'){repTarget=sel;$('afile').click();return}
  snap();
  if(a==='dup'){
    const targets=selSet.length>1?selSet:[sel];
    const clones=targets.map(src=>{
      const n=cloneLayer(src);
      n.x+=24;n.y+=24;
      if(n.kind==='group')n.name=getNextGroupName();
      pool.push(n);
      return n;
    });
    sel=clones[clones.length-1];selSet=clones;
  }
  if(a==='del'){
    const targets=selSet.length>1?selSet:[sel];
    if(activeGroup)activeGroup.children=(activeGroup.children||[]).filter(x=>!targets.includes(x));
    else layers=layers.filter(x=>!targets.includes(x));
    const nextPool=activeGroup?(activeGroup.children||[]):layers;
    sel=nextPool[nextPool.length-1]||null;selSet=sel?[sel]:[];multiMode=false;openPanel(null);
  }
  const i=pool.indexOf(sel);
  if(a==='front'&&i>=0&&i<pool.length-1)pool.splice(i+1,0,pool.splice(i,1)[0]);
  if(a==='back'&&i>0)pool.splice(i-1,0,pool.splice(i,1)[0]);
  if(a==='lock'&&sel)sel.locked=!sel.locked;
  renderAll();
};

/* AJUSTE 1 y 2: Interacción de puntero en el área del lienzo (la coordinación de dedos está al final) */
const capturePtr=id=>{try{$('stagewrap').setPointerCapture(id)}catch(_){}};
function stageDown(e){
  if(ucpEyeMode){
    ucpEyeDrag=true;
    capturePtr(e.pointerId);
    sampleCanvasAtClient(e.clientX,e.clientY);
    return;
  }

  menuOpen=false;$('ctxmenu').classList.remove('on');
  if(pastePop){pastePop=null;placeCtx()}
  const[px,py]=e2c(e);

  if(panel==='bg'&&sel&&sel.kind==='image'&&!sel.locked){
    const g=geo(sel),dx=px-g.cx,dy=py-g.cy,c=Math.cos(-g.rad),s=Math.sin(-g.rad);
    const lx=(dx*c-dy*s)/g.k+sel.w/2,ly=(dx*s+dy*c)/g.k+sel.h/2;
    if(lx>=0&&lx<sel.w&&ly>=0&&ly<sel.h){
      const p=frameAt(sel,Math.max(0,tm-sel.st)+(sel.toff||0)).getContext('2d').getImageData(lx|0,ly|0,1,1).data;
      if(p[3]>0){
        const hex=rgb2([p[0],p[1],p[2]]);
        $('abgcol').value=hex;$('abghex').value=hex.toUpperCase();
        snap();applyBgToLayer(sel);toast('Color tomado: '+hex.toUpperCase());return;
      }
    }
  }

  const h=hit(px,py);
  if(!h){
    const inCanvas=px>=0&&px<=W&&py>=0&&py<=H;
    if(!inCanvas){
      if(activeGroup){
        const grp=activeGroup;
        activeGroup=null;sel=grp;selSet=[grp];multiMode=false;openPanel(null);renderAll();
      }else if(sel||selSet.length){
        sel=null;selSet=[];multiMode=false;openPanel(null);renderAll();
      }
      return;
    }
    if(activeGroup){
      const grp=activeGroup;
      activeGroup=null;sel=grp;selSet=[grp];multiMode=false;openPanel(null);renderAll();return;
    }
    if(!multiMode){sel=null;selSet=[];openPanel(null);renderAll()}
    return;
  }

  if(h.multi){
    snap();
    const mb=getMultiBounds();
    drag={
      multi:true,m:h.m,px,py,mb0:mb,
      items:selSet.filter(L=>L&&L.vis&&!L.locked).map(L=>({L,x0:L.x,y0:L.y,sc0:L.sc,rot0:L.rot})),
      a0:Math.atan2(py-mb.cy,px-mb.cx),
      d0:Math.max(10,Math.hypot(px-mb.cx,py-mb.cy))
    };
    capturePtr(e.pointerId);return;
  }

  const L=h.L;
  const now=Date.now();
  if(L.kind==='group'&&sel===L&&!multiMode&&now-lastTap<340){
    lastTap=0;enterGroup(L);return;
  }
  if(L.kind==='text'&&sel===L&&!multiMode&&now-lastTap<340){
    lastTap=0;openPanel('tedit');return;
  }
  lastTap=now;

  if(multiMode){
    if(selSet.includes(L))selSet=selSet.filter(x=>x!==L);
    else selSet.push(L);
    sel=selSet[selSet.length-1]||null;
    renderAll();return;
  }

  if(sel!==L){
    sel=L;selSet=[L];
    if(panel&&!['capas','export'].includes(panel))openPanel(null);
    renderAll();
  }
  snap();
  const g=geo(L);
  const startSc=L.sc,startFs=L.fs||48;
  drag={L,m:h.m,c:h.c,e:h.e,px,py,x0:L.x,y0:L.y,w0:L.w,h0:L.h,sc0:startSc,fs0:startFs,rot0:L.rot,
    cl0:L.cl||0,cr0:L.cr||0,ct0:L.ct||0,cb0:L.cb||0,
    a0:Math.atan2(py-g.cy,px-g.cx),d0:Math.max(10,Math.hypot(px-g.cx,py-g.cy))};
  capturePtr(e.pointerId);
}
function stageMove(e){
  if(ucpEyeMode&&ucpEyeDrag){
    sampleCanvasAtClient(e.clientX,e.clientY);
    return;
  }
  if(!drag)return;const[px,py]=e2c(e);
  if(drag.multi){
    const mb=drag.mb0;
    if(drag.m==='mmv'){
      const dx=px-drag.px,dy=py-drag.py;
      drag.items.forEach(it=>{it.L.x=it.x0+dx;it.L.y=it.y0+dy});
    }else if(drag.m==='msc'){
      const f=Math.hypot(px-mb.cx,py-mb.cy)/drag.d0;
      drag.items.forEach(it=>{
        it.L.x=mb.cx+(it.x0-mb.cx)*f;
        it.L.y=mb.cy+(it.y0-mb.cy)*f;
        it.L.sc=clamp(Math.round(it.sc0*f),5,800);
      });
    }else if(drag.m==='mrot'){
      const dAng=(Math.atan2(py-mb.cy,px-mb.cx)-drag.a0)*180/Math.PI;
      const rad=dAng*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
      drag.items.forEach(it=>{
        const dx=it.x0-mb.cx,dy=it.y0-mb.cy;
        it.L.x=mb.cx+dx*cos-dy*sin;it.L.y=mb.cy+dx*sin+dy*cos;
        it.L.rot=((it.rot0+dAng+540)%360)-180;
      });
    }
    return;
  }
  const L=drag.L,g=geo(L);
  if(drag.m==='mv'){
    if(activeGroup){
      L.x=drag.x0+px-drag.px;
      L.y=drag.y0+py-drag.py;
      snapGuides={x:[],y:[],gaps:[]};
    }else{
      const[sx,sy]=applySmartSnap(L,drag.x0+px-drag.px,drag.y0+py-drag.py);
      L.x=sx;L.y=sy;
    }
  }
  else if(drag.m==='sc'){
    const factor=Math.hypot(px-g.cx,py-g.cy)/drag.d0;
    L.sc=clamp(Math.round(drag.sc0*factor),5,800);
  }
  else if(drag.m==='rot')L.rot=Math.round((drag.rot0+(Math.atan2(py-g.cy,px-g.cx)-drag.a0)*180/Math.PI+540)%360-180);
  else if(drag.m==='sresize'){
    const dx=px-drag.px,dy=py-drag.py,c=Math.cos(-g.rad),s=Math.sin(-g.rad);
    const lx=(dx*c-dy*s)/g.k,ly=(dx*s+dy*c)/g.k;
    if(L.kind==='text'){
      if(drag.e===1||drag.e===3){
        const sign=drag.e===1?1:-1;
        L.boxW=Math.max(40,Math.round(drag.w0+sign*lx*2));
        measureTextLayer(L);
      }else{
        const sign=drag.e===2?1:-1;
        L.fs=clamp(Math.round(drag.fs0+sign*ly*0.7),10,400);
        measureTextLayer(L);
      }
    }else if(L.kind==='shape'){
      if(drag.e===1||drag.e===3){
        const sign=drag.e===1?1:-1;
        L.w=clamp(Math.round(drag.w0+sign*lx*2),12,2000);
      }else{
        const sign=drag.e===2?1:-1;
        L.h=clamp(Math.round(drag.h0+sign*ly*2),6,2000);
      }
    }
  }else if(drag.m==='crop'){
    const dx=px-drag.px,dy=py-drag.py,c=Math.cos(-g.rad),s=Math.sin(-g.rad);
    const lx=(dx*c-dy*s)/(L.w*g.k),ly=(dx*s+dy*c)/(L.h*g.k);
    if(drag.e===0)L.ct=clamp(drag.ct0+ly,0,.85-(L.cb||0));
    if(drag.e===2)L.cb=clamp(drag.cb0-ly,0,.85-(L.ct||0));
    if(drag.e===3)L.cl=clamp(drag.cl0+lx,0,.85-(L.cr||0));
    if(drag.e===1)L.cr=clamp(drag.cr0-lx,0,.85-(L.cl||0));
  }
}
const endDrag=()=>{
  if(ucpEyeMode){
    ucpEyeDrag=false;
    return;
  }
  const hadDrag=!!drag;
  drag=null;snapGuides={x:[],y:[],gaps:[]};
  if(hadDrag)scheduleAutoCopy(250);
};

/* AJUSTE 2: Deseleccionar al hacer clic fuera del lienzo en cualquier parte de la aplicación */
document.addEventListener('pointerdown',e=>{
  if(ucpEyeMode)return;
  if(e.target.closest('#stagewrap,#ctx,#sheet,#foot,.bottom-dock,.top'))return;
  clearLongPress();
  if(pastePop){pastePop=null;placeCtx()}
  if(scSel){scSel=false;if(panel==='scdur')openPanel(null);renderAll()}
  if(tlSel){tlSel=null;if(panel==='tldur'||panel==='anim')openPanel(null);renderAll()}
  if(activeGroup){
    const grp=activeGroup;
    activeGroup=null;sel=grp;selSet=[grp];multiMode=false;openPanel(null);renderAll();
  }else if(sel||selSet.length){
    sel=null;selSet=[];multiMode=false;menuOpen=false;$('ctxmenu').classList.remove('on');openPanel(null);renderAll();
  }
},true);

function renderAll(){
  renderList();
  renderSideLayers();
  if(tlOpen)renderTL();
  updateMultiBar();
  renderFooter();
}

/* =========================================================================
   PANEL DE DESCARGA / EXPORTACIÓN (PNG, JPG, GIF, MP4)
   ========================================================================= */
function getExportResolution(){
  const fmt=$('expfmt').value;
  if(fmt==='png'||fmt==='jpg'){
    const mult=+$('expimgq').value||1;
    return{w:Math.round(W*mult),h:Math.round(H*mult)};
  }
  if(fmt==='gif'){
    const q=$('expgifq').value;
    const maxDim=q==='low'?320:q==='high'?640:480;
    const scale=Math.min(1,maxDim/Math.max(W,H));
    return{w:Math.max(16,Math.round(W*scale)),h:Math.max(16,Math.round(H*scale))};
  }
  const mq=$('expmp4q').value;
  if(mq==='orig')return{w:W,h:H};
  const targetShort=parseInt(mq,10)||720;
  const shortSide=Math.min(W,H);
  const scale=targetShort/Math.max(1,shortSide);
  let ew=Math.round(W*scale),eh=Math.round(H*scale);
  if(ew%2!==0)ew++;
  if(eh%2!==0)eh++;
  return{w:ew,h:eh};
}

function updateExportUI(){
  const fmt=$('expfmt').value;
  $('exp_img_box').style.display=(fmt==='png'||fmt==='jpg')?'block':'none';
  $('exp_gif_box').style.display=(fmt==='gif')?'block':'none';
  $('exp_mp4_box').style.display=(fmt==='mp4')?'block':'none';

  const dim=getExportResolution();
  if(fmt==='png'||fmt==='jpg'){
    const mult=+$('expimgq').value||1;
    $('expimgqv').textContent=mult;
    $('expimgdim').textContent=`${dim.w} × ${dim.h} px`;
    $('expimgwarn').textContent=fmt==='png'
      ?'Las animaciones no se reproducen al exportarlas como PNG.'
      :'JPG no admite transparencia ni animaciones; el fondo transparente se guardará en blanco.';
  }else if(fmt==='mp4'){
    const mq=$('expmp4q').value;
    $('expmp4dim').textContent=mq==='orig'
      ?`Tamaño original del lienzo (${dim.w} × ${dim.h} px)`
      :`Resolución de salida: ${dim.w} × ${dim.h} px`;
  }
}

$('expfmt').onchange=updateExportUI;
$('expimgq').oninput=updateExportUI;
$('expgifq').onchange=updateExportUI;
$('expmp4q').onchange=updateExportUI;

$('adownload').onclick=()=>openPanel(panel==='export'?null:'export');

async function exportRasterImage(fmt){
  const{w,h}=getExportResolution();
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.save();
  ctx.scale(w/W,h/H);
  renderTo(ctx,tm,fmt==='jpg');
  ctx.restore();
  const mime=fmt==='jpg'?'image/jpeg':'image/png';
  const quality=fmt==='jpg'?0.92:undefined;
  const blob=await new Promise(res=>c.toBlob(res,mime,quality));
  save(blob,`${exportBaseName()}.${fmt}`);
}

async function exportAnimatedGIF(){
  const{w,h}=getExportResolution();
  const q=$('expgifq').value;
  const fps=q==='low'?10:q==='high'?20:15;
  const n=Math.max(1,Math.round(projT()*fps));
  const out=[];
  const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
  const tctx=tmp.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<n;i++){
    $('ast').textContent=`Renderizando fotograma ${i+1}/${n}...`;
    await new Promise(r=>setTimeout(r,0));
    tctx.save();
    tctx.scale(w/W,h/H);
    renderGlobalTo(tctx,i/fps,false);
    tctx.restore();
    out.push({data:tctx.getImageData(0,0,w,h),delay:1000/fps});
  }
  $('ast').textContent='Codificando archivo GIF...';
  await new Promise(r=>setTimeout(r,20));
  const bytes=encodeGIF(out,w,h);
  save(new Blob([bytes],{type:'image/gif'}),`${exportBaseName()}.gif`);
}

async function exportMP4Video(){
  const{w,h}=getExportResolution();
  const fps=24;
  const TTv=projT(),totalFrames=Math.max(1,Math.round(TTv*fps));
  const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
  const tctx=tmp.getContext('2d');

  if(!tmp.captureStream||typeof MediaRecorder==='undefined'){
    throw new Error('Tu navegador no soporta grabación de video.');
  }

  const mimeCandidates=[
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  const chosenMime=mimeCandidates.find(m=>MediaRecorder.isTypeSupported(m))||'';
  const isTrueMp4=chosenMime.includes('mp4');

  const stream=tmp.captureStream(fps);
  const recorder=chosenMime?new MediaRecorder(stream,{mimeType:chosenMime,videoBitsPerSecond:5000000}):new MediaRecorder(stream);
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data&&e.data.size>0)chunks.push(e.data)};

  const stopped=new Promise(res=>{recorder.onstop=res});
  recorder.start();

  const frameMs=1000/fps;
  for(let i=0;i<totalFrames;i++){
    const pct=Math.round(((i+1)/totalFrames)*100);
    $('ast').textContent=`Grabando video ${pct}%...`;
    tctx.save();
    tctx.scale(w/W,h/H);
    renderGlobalTo(tctx,(i/fps)%TTv,true);
    tctx.restore();
    await new Promise(r=>setTimeout(r,frameMs));
  }

  recorder.stop();
  await stopped;
  const blob=new Blob(chunks,{type:chosenMime||'video/mp4'});
  save(blob,`${exportBaseName()}.${isTrueMp4?'mp4':'webm'}`);
}

$('expdl').onclick=async()=>{
  stashScene();
  if(!scenes.some(sc=>sc.layers.length||sc.aBg)){
    toast('Agrega un elemento o color de fondo primero');
    return;
  }
  const fmt=$('expfmt').value;
  $('expdl').disabled=true;
  setPlaying(false);
  $('ast').textContent='Preparando archivo...';
  try{
    if(fmt==='png'||fmt==='jpg'){
      await exportRasterImage(fmt);
      $('ast').textContent=`¡${fmt.toUpperCase()} descargado!`;
    }else if(fmt==='gif'){
      await exportAnimatedGIF();
      $('ast').textContent='¡GIF descargado!';
    }else if(fmt==='mp4'){
      await exportMP4Video();
      $('ast').textContent='¡Video descargado!';
    }
    setTimeout(()=>{$('ast').textContent=''},2400);
  }catch(err){
    $('ast').textContent='Error al exportar: '+err.message;
  }
  $('expdl').disabled=false;
};


/* ===== Zoom del lienzo (solo la vista; no cambia tamaños ni posiciones reales) ===== */
let vz=1,vpx=0,vpy=0;
const viewEl=document.querySelector('.view');
function applyView(){
  const sw=$('stagewrap').getBoundingClientRect(),vw=viewEl.offsetWidth*vz,vh=viewEl.offsetHeight*vz;
  const mx=Math.max(sw.width,vw)/2,my=Math.max(sw.height,vh)/2;
  vpx=clamp(vpx,-mx,mx);vpy=clamp(vpy,-my,my);
  if(vz===1){vpx=0;vpy=0}
  viewEl.style.transform=`translate(${vpx}px,${vpy}px) scale(${vz})`;
  $('zpct').textContent=Math.round(vz*100)+'%';
}
function zoomAt(nz,qx,qy){
  nz=clamp(nz,.5,5);if(Math.abs(nz-1)<.03)nz=1;
  const r=viewEl.getBoundingClientRect(),c0x=r.left+r.width/2-vpx,c0y=r.top+r.height/2-vpy;
  vpx=qx-c0x-nz*(qx-c0x-vpx)/vz;vpy=qy-c0y-nz*(qy-c0y-vpy)/vz;
  vz=nz;applyView();
}
$('stagewrap').addEventListener('wheel',e=>{
  if(!(e.ctrlKey||e.metaKey))return;
  e.preventDefault();
  zoomAt(vz*Math.exp(-e.deltaY*0.0025),e.clientX,e.clientY);
},{passive:false});
const zMid=()=>{const r=$('stagewrap').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
$('zin').onclick=()=>zoomAt(vz*1.25,...zMid());
$('zout').onclick=()=>zoomAt(vz/1.25,...zMid());
$('zpct').onclick=()=>{vz=1;vpx=0;vpy=0;applyView()};
window.addEventListener('resize',applyView);

/* ===== Coordinador de gestos: un dedo edita, dos dedos SOLO hacen zoom =====
   Un toque no actúa hasta saber que es de un solo dedo (se mueve o se levanta). Si llega un segundo dedo,
   se descarta o deshace lo que el primero hubiera iniciado y el gesto queda reservado para el zoom
   hasta que se levanten todos los dedos. */
const ptrs=new Map();
let zg=null,zpan=null,tPend=null,pinchLock=false,tUndo=null;
const TOUCH_SLOP=8;
const touchIds=()=>[...ptrs.keys()].filter(id=>ptrs.get(id).touch);
function startEmptyLongPress(e){
  clearLongPress();
  if(!hasClip()||ucpEyeMode)return;
  const[px,py]=e2c(e);
  if(px<0||px>W||py<0||py>H)return;
  if(hit(px,py))return;
  lpStart={id:e.pointerId,x:e.clientX,y:e.clientY,px,py};
  lpTimer=setTimeout(()=>{
    lpTimer=null;
    if(!lpStart||pinchLock||drag)return;
    if(tPend&&tPend.pointerId===lpStart.id){
      flushPending();
    }
    if(activeGroup){
      const grp=activeGroup;
      activeGroup=null;sel=grp;selSet=[grp];multiMode=false;openPanel(null);
    }
    sel=null;selSet=[];multiMode=false;openPanel(null);
    pastePop={cx:lpStart.px,cy:lpStart.py};
    lpStart=null;
    renderAll();
    placeCtx();
  },450);
}
function beginStage(e){
  stageDown(e);
  if(!drag&&!ucpEyeMode&&vz!==1&&ptrs.size===1)zpan={x0:e.clientX,y0:e.clientY,vpx0:vpx,vpy0:vpy};
}
function flushPending(){
  const p=tPend;tPend=null;
  const u={sel,selSet:[...selSet],multiMode,activeGroup,panel,hist:[...hist],redo:[...redoStack],lastTap,items:new Map()};
  const keep=L=>{if(L&&!u.items.has(L))u.items.set(L,Object.assign({},L))};
  keep(sel);
  beginStage(p);
  if(drag)(drag.multi?drag.items.map(it=>it.L):[drag.L]).forEach(keep);
  tUndo=u;
}
function rollbackTouch(){
  const u=tUndo;tUndo=null;if(!u)return;
  drag=null;
  u.items.forEach((copy,L)=>Object.assign(L,copy));
  hist=u.hist;redoStack=u.redo;updHistBtns();
  sel=u.sel;selSet=u.selSet;multiMode=u.multiMode;activeGroup=u.activeGroup;lastTap=0;
  if(panel!==u.panel)openPanel(u.panel);
  renderAll();
}
function startPinch(){
  const[a,b]=touchIds().map(id=>ptrs.get(id)),r=viewEl.getBoundingClientRect();
  zg={d0:Math.max(10,Math.hypot(b.x-a.x,b.y-a.y)),vz0:vz,vpx0:vpx,vpy0:vpy,
    mx0:(a.x+b.x)/2,my0:(a.y+b.y)/2,c0x:r.left+r.width/2-vpx,c0y:r.top+r.height/2-vpy};
}
function movePinch(){
  const ids=touchIds();if(!zg||ids.length<2)return;
  const a=ptrs.get(ids[0]),b=ptrs.get(ids[1]),d=Math.max(10,Math.hypot(b.x-a.x,b.y-a.y));
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  const nz=clamp(zg.vz0*d/zg.d0,.5,5);
  vpx=zg.mx0-zg.c0x-nz*(zg.mx0-zg.c0x-zg.vpx0)/zg.vz0+(mx-zg.mx0);
  vpy=zg.my0-zg.c0y-nz*(zg.my0-zg.c0y-zg.vpy0)/zg.vz0+(my-zg.my0);
  vz=nz;applyView();
}
$('stagewrap').addEventListener('pointerdown',e=>{
  if(e.target.closest('.multi-bar,.side-layers,.zoom-pill'))return;
  const touch=e.pointerType==='touch';
  if(touch&&e.isPrimary){touchIds().forEach(id=>ptrs.delete(id));pinchLock=false;zg=null;tPend=null;tUndo=null}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,touch});
  if(!touch){
    beginStage(e);
    startEmptyLongPress(e);
    return;
  }
  if(touchIds().length>=2){
    clearLongPress();
    if(!pinchLock){
      pinchLock=true;tPend=null;zpan=null;rollbackTouch();
      drag=null;ucpEyeDrag=false;snapGuides={x:[],y:[],gaps:[]};
      startPinch();
    }else if(!zg)startPinch();
    return;
  }
  if(pinchLock)return;
  tPend={pointerId:e.pointerId,pointerType:'touch',clientX:e.clientX,clientY:e.clientY,target:e.target};
  startEmptyLongPress(e);
});
$('stagewrap').addEventListener('pointermove',e=>{
  const p=ptrs.get(e.pointerId);
  if(p){p.x=e.clientX;p.y=e.clientY}
  if(lpStart&&e.pointerId===lpStart.id&&Math.hypot(e.clientX-lpStart.x,e.clientY-lpStart.y)>=TOUCH_SLOP){
    clearLongPress();
  }
  if(pinchLock){if(p)movePinch();return}
  if(tPend){
    if(e.pointerId!==tPend.pointerId||Math.hypot(e.clientX-tPend.clientX,e.clientY-tPend.clientY)<TOUCH_SLOP)return;
    flushPending();
  }
  stageMove(e);
  if(zpan&&!drag&&ptrs.size===1){
    const dx=e.clientX-zpan.x0,dy=e.clientY-zpan.y0;
    if(zpan.moved||Math.hypot(dx,dy)>4){zpan.moved=true;vpx=zpan.vpx0+dx;vpy=zpan.vpy0+dy;applyView()}
  }
});
function pointerEnd(e){
  if(lpStart&&lpStart.id===e.pointerId)clearLongPress();
  if(!ptrs.has(e.pointerId))return;
  if(tPend&&tPend.pointerId===e.pointerId){
    if(e.type==='pointerup')flushPending();else tPend=null;
  }
  ptrs.delete(e.pointerId);zpan=null;
  if(pinchLock){
    const n=touchIds().length;
    if(n<2)zg=null;else startPinch();
    if(!n)pinchLock=false;
    return;
  }
  tUndo=null;
  endDrag();
}
window.addEventListener('pointerup',pointerEnd);
window.addEventListener('pointercancel',pointerEnd);
/* =========================================================================
   ARCHIVOS: proyectos editables, autoguardado y recuperación (IndexedDB)
   - projects: lo que se guarda con "Guardar" / "Guardar como"
   - draft:    copia automática del trabajo en curso (no pisa el proyecto guardado)
   - assets:   fotogramas de imágenes y GIF en PNG, compartidos entre proyectos
   ========================================================================= */
const FILE_FORMAT='brickmate-project',FILE_VERSION=2,UNTITLED='Proyecto sin título';
let proj={id:null,name:UNTITLED},savedSig='';
let fmAutoRun=null,fmAutoFail=0;
let fmReady=false,fmBusy=false,fmError=false,fmNoDB=false,draftKey=null,fmPendSig=null,fmLastDraft=0,fmQueue=Promise.resolve();
const assetIds=new WeakMap(),assetBlobs=new WeakMap();
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const assetId=c=>{let id=assetIds.get(c);if(!id){id=newId();assetIds.set(c,id)}return id};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- IndexedDB ---------- */
let dbP=null;
function openDB(){
  if(dbP)return dbP;
  dbP=new Promise((res,rej)=>{
    if(!window.indexedDB)return rej(new Error('Este navegador no permite almacenamiento local'));
    const timer=setTimeout(()=>rej(new Error('El almacenamiento no respondió')),8000);
    const r=indexedDB.open('brickmate',1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('projects',{keyPath:'id'});d.createObjectStore('assets');d.createObjectStore('draft')};
    r.onsuccess=()=>{clearTimeout(timer);r.result.onversionchange=()=>{r.result.close();dbP=null};r.result.onclose=()=>{dbP=null};res(r.result)};
    r.onerror=()=>{clearTimeout(timer);rej(r.error)};
  });
  dbP.catch(()=>{dbP=null});
  return dbP;
}
function dbTx(stores,mode,fn){
  return openDB().then(d=>new Promise((res,rej)=>{
    const t=d.transaction(stores,mode);let req;
    t.oncomplete=()=>res(req?req.result:undefined);
    t.onerror=t.onabort=()=>rej(t.error||new Error('Error de almacenamiento'));
    try{req=fn(t)}catch(err){try{t.abort()}catch(_){}rej(err)}
  }));
}
const dbGet=(store,key)=>dbTx([store],'readonly',t=>t.objectStore(store).get(key));
const dbAll=store=>dbTx([store],'readonly',t=>t.objectStore(store).getAll());

/* ---------- Estado <-> datos ---------- */
function serialize(forSig){
  const used=new Map();
  stashScene();
  /* un proyecto de una sola escena se guarda exactamente en el formato anterior (compatible); con varias escenas se añade `scenes` */
  const doc=scenes.length>1
    ?{W,H,T:scenes[0].T,aBg:scenes[0].aBg,aBgRGB:scenes[0].aBgRGB,layers:[],cur:curScene,scenes:scenes.map(sc=>({id:sc.id,T:sc.T,aBg:sc.aBg,aBgRGB:sc.aBgRGB,tr:sc.tr||null,layers:sc.layers}))}
    :{W,H,T,aBg,aBgRGB,layers};
  const json=JSON.stringify(doc,function(k,v){
    if(k[0]==='_')return undefined;
    if(forSig&&this.kind==='text'&&(k==='w'||k==='h'))return undefined; /* se recalculan al cargar la fuente */
    if(v instanceof HTMLCanvasElement){const id=assetId(v);used.set(id,v);return{$a:id}}
    return v;
  });
  return{json,used};
}
const currentSig=()=>serialize(true).json;
const isDirty=()=>currentSig()!==savedSig;

function canvasBlob(c){
  let p=assetBlobs.get(c);
  if(!p){
    p=new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('No se pudo guardar una imagen')),'image/png'));
    assetBlobs.set(c,p);p.catch(()=>assetBlobs.delete(c));
  }
  return p;
}
const encodeAssets=used=>Promise.all([...used].map(async([id,c])=>[id,await canvasBlob(c)]));
/* Imágenes y registro se escriben en una sola transacción: o se guarda todo o nada */
async function writeRecord(store,record,used,key){
  const blobs=await encodeAssets(used);
  record.assets=blobs.map(b=>b[0]);
  await dbTx(['assets',store],'readwrite',t=>{
    const as=t.objectStore('assets');
    blobs.forEach(([id,blob])=>{const q=as.count(id);q.onsuccess=()=>{if(!q.result)as.put(blob,id)}});
    return key===undefined?t.objectStore(store).put(record):t.objectStore(store).put(record,key);
  });
}
async function blobToCanvas(blob){
  const bmp=await createImageBitmap(blob),c=document.createElement('canvas');
  c.width=bmp.width;c.height=bmp.height;c.getContext('2d').drawImage(bmp,0,0);bmp.close&&bmp.close();
  return c;
}
/* Reconstruye el estado completo ANTES de tocar el lienzo, así un fallo no daña el proyecto actual */
async function reviveState(json,getBlob,keepIds){
  const ids=new Set();
  JSON.parse(json,(k,v)=>{if(v&&typeof v==='object'&&typeof v.$a==='string')ids.add(v.$a);return v});
  const map=new Map();
  for(const id of ids){
    const blob=await getBlob(id);
    if(!blob)throw new Error('Falta una imagen del proyecto');
    const c=await blobToCanvas(blob);
    if(keepIds){assetIds.set(c,id);assetBlobs.set(c,Promise.resolve(blob))}
    map.set(id,c);
  }
  const st=JSON.parse(json,(k,v)=>(v&&typeof v==='object'&&typeof v.$a==='string')?map.get(v.$a):v);
  if(!st||!Array.isArray(st.layers)||!(st.W>0)||!(st.H>0)||!(st.T>0)||!Array.isArray(st.aBgRGB))throw new Error('Los datos del proyecto no son válidos');
  if(st.scenes!==undefined&&(!Array.isArray(st.scenes)||!st.scenes.length||st.scenes.some(x=>!x||!Array.isArray(x.layers)||!(x.T>0)||!Array.isArray(x.aBgRGB))))throw new Error('Los datos de las escenas no son válidos');
  return st;
}
const loadStored=json=>reviveState(json,id=>dbGet('assets',id),true);
function applyProject(st){
  /* proyectos antiguos (sin escenas) = una única escena; con escenas, la activa aporta los campos de nivel superior */
  if(Array.isArray(st.scenes)&&st.scenes.length){
    const cu=clamp(st.cur|0,0,st.scenes.length-1),a=st.scenes[cu];
    st=Object.assign({},st,{T:a.T,aBg:!!a.aBg,aBgRGB:a.aBgRGB,layers:a.layers,cur:cu});
  }else st=Object.assign({},st,{scenes:undefined});
  setPlaying(false);animPreview=null;tm=0;drag=null;cdrag=null;sideDrag=null;repTarget=null;tPend=null;tUndo=null;
  sel=null;selSet=[];multiMode=false;activeGroup=null;snapGuides={x:[],y:[],gaps:[]};ucpLastHex='';
  openPanel(null);
  layers=[];
  applyState(Object.assign({},st,{sel:-1,selSet:[],activeGroupIdx:-1}));
  hist=[];redoStack=[];updHistBtns();
  vz=1;vpx=0;vpy=0;applyView();
  remeasureAllText();
  loadProjectFonts(layers);
  render(0);
}
function loadProjectFonts(list){
  if(!document.fonts||!document.fonts.load)return;
  list.forEach(L=>{
    if(L.kind==='group')loadProjectFonts(L.children||[]);
    else if(L.kind==='text')document.fonts.load(getTextFont(L),L.txt||'a').then(()=>remeasureAllText()).catch(()=>{});
  });
}
const blankState=()=>({W:1080,H:1080,T:5,aBg:false,aBgRGB:[255,255,255],layers:[]});
function makeProjectThumb(){
  const k=160/Math.max(W,H),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));
  const x=c.getContext('2d');x.scale(c.width/W,c.height/H);
  stashScene();
  renderSceneTo(x,scenes[0].T/2,false,scenes[0]);
  return c.toDataURL('image/png');
}

/* ---------- Autoguardado ---------- */
const keyFor=sig=>JSON.stringify([proj.id,proj.name,sig===savedSig,sig]);
function saveDraft(){
  const job=fmQueue.then(async()=>{
    const sig=currentSig(),key=keyFor(sig);
    if(key===draftKey)return;
    const{json,used}=serialize(false);
    const rec={projectId:proj.id,name:proj.name,savedSig,data:json,modified:Date.now()};
    await writeRecord('draft',rec,used,'current');
    draftKey=key;fmError=false;fmLastDraft=Date.now();
  }).catch(err=>{console.error(err);fmError=true}).then(()=>updStatus());
  fmQueue=job;return job;
}
function updStatus(sig){
  if(!fmReady)return;
  sig=sig||currentSig();
  const dirty=sig!==savedSig,stored=draftKey===keyFor(sig);
  let cls,txt;
  if(fmNoDB){cls='err';txt='Autoguardado no disponible'}
  else if(fmError){cls='err';txt='No se pudo autoguardar'}
  else if(dirty){cls='pend';txt=stored?'Sin guardar · autoguardado ✓':'Sin guardar · autoguardando…'}
  else if(proj.id){cls='ok';txt='Guardado'}
  else{cls='new';txt='Proyecto nuevo'}
  const el=$('fm_status');
  if(el.textContent!==txt)el.textContent=txt;
  el.className='fm-status '+cls;
  $('afiles').dataset.state=cls;
  const cur=$('fm_curstate');if(cur){cur.textContent=txt;cur.className='fm-state '+cls}
}
/* Autoguardado: actualiza el MISMO proyecto (mismo id y nombre); si es nuevo, lo crea una sola vez y a partir de ahí lo actualiza */
function autoSaveProject(){
  if(fmAutoRun)return fmAutoRun;
  const fresh=!proj.id;
  if(fresh)proj={id:newId(),name:proj.name}; /* el id se fija ya, así ningún otro guardado crea un duplicado */
  const id=proj.id,name=proj.name;
  fmAutoRun=(async()=>{
    try{
      await storeProject(id,name,true);
      fmError=false;fmAutoFail=0;
      renderFilesPanel();
    }catch(err){
      console.error(err);fmAutoFail=Date.now();
      if(fresh&&proj.id===id)proj={id:null,name:proj.name};
      await saveDraft();
    }finally{fmAutoRun=null;updStatus()}
  })();
  return fmAutoRun;
}
function scheduleAutoCopy(delay=600){
  if(!fmReady)return;
  updStatus();
  clearTimeout(scheduleAutoCopy._t);
  scheduleAutoCopy._t=setTimeout(runAutoCopy,delay);
}
function runAutoCopy(){
  if(!fmReady||fmBusy||fmNoDB)return;
  if(drag||cdrag||sideDrag||scDrag||ptrs.size)return;
  const sig=currentSig();
  updStatus(sig);
  if(keyFor(sig)===draftKey)return;
  if(sig!==savedSig){
    if(fmAutoRun){scheduleAutoCopy._t=setTimeout(runAutoCopy,500);return}
    if(Date.now()-fmAutoFail<3000)return;
    autoSaveProject();
  }else saveDraft();
}
$('sheet').addEventListener('input',e=>{
  if(e.target&&['expfmt','expimgq','expgifq','expmp4q'].includes(e.target.id))return;
  scheduleAutoCopy(700);
});
const flushDraft=()=>{if(fmReady&&!fmBusy&&!fmNoDB)saveDraft()};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushDraft()});
window.addEventListener('pagehide',flushDraft);
window.addEventListener('beforeunload',e=>{
  if(!fmReady)return;
  const sig=currentSig();
  const unsafe=fmNoDB||fmError?sig!==savedSig:draftKey!==keyFor(sig);
  if(unsafe){flushDraft();e.preventDefault();e.returnValue=''}
});

/* ---------- Ventanas de diálogo ---------- */
function ask({title,msg='',input,buttons}){
  return new Promise(res=>{
    const m=$('fm_modal');
    $('fm_mtitle').textContent=title;$('fm_mmsg').textContent=msg;$('fm_mmsg').style.display=msg?'':'none';
    const inp=$('fm_minput');inp.style.display=input===undefined?'none':'';inp.value=input??'';
    const close=v=>{m.classList.remove('on');inp.onkeydown=null;res(v)};
    $('fm_mbtns').innerHTML='';
    buttons.forEach(([val,label,cls])=>{
      const b=document.createElement('button');b.type='button';b.className='btn '+cls;b.textContent=label;b.dataset.v=val;
      b.onclick=()=>close(input!==undefined&&val==='ok'?(inp.value.trim().slice(0,80)||UNTITLED):val==='cancel'?null:val);
      $('fm_mbtns').appendChild(b);
    });
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();close(inp.value.trim().slice(0,80)||UNTITLED)}else if(e.key==='Escape')close(null)};
    m.classList.add('on');
    if(input!==undefined)setTimeout(()=>{inp.focus();inp.select()},40);
  });
}
const askName=(title,def)=>ask({title,input:def,buttons:[['cancel','Cancelar','sec'],['ok','Aceptar','pri']]});
const showError=(title,err)=>ask({title,msg:(err&&err.name==='QuotaExceededError')
  ?'No queda espacio de almacenamiento en el navegador. Usa "Descargar proyecto" para conservar tu trabajo.'
  :((err&&err.message)||'Error desconocido'),buttons:[['ok','Entendido','pri']]});
function setBusy(v,txt){fmBusy=v;$('fm_busytxt').textContent=txt||'';$('fm_busy').classList.toggle('on',v)}
window.addEventListener('keydown',e=>{
  if((fmBusy||$('fm_modal').classList.contains('on'))&&e.target!==$('fm_minput')&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.stopImmediatePropagation()}
},true);
function canSwitch(){
  if(!fmReady||fmBusy)return false;
  if(aiBusy||$('expdl').disabled){toast('Espera a que termine el proceso en curso');return false}
  return true;
}
/* Antes de abandonar un proyecto con cambios sin guardar */
async function confirmLeave(){
  if(!isDirty())return true;
  const r=await ask({title:'Hay cambios sin guardar',msg:`¿Quieres guardar "${proj.name}" antes de continuar? Si no lo guardas, esos cambios se perderán.`,
    buttons:[['save','Guardar','pri'],['discard','No guardar','fm-danger'],['cancel','Cancelar','sec']]});
  if(r==='save')return saveProject();
  return r==='discard';
}

/* ---------- Operaciones ---------- */
async function storeProject(id,name,auto){
  /* se toma la foto del estado en este instante */
  const sig=currentSig(),{json,used}=serialize(false),thumb=makeProjectThumb(),now=Date.now();
  const prev=await dbGet('projects',id);
  await writeRecord('projects',{id,name,created:prev?prev.created:now,modified:now,thumb,data:json},used);
  /* autoguardado: si mientras tanto se cambió de proyecto, no se toca el estado del nuevo */
  if(auto&&proj.id!==id)return;
  proj={id,name};savedSig=sig;
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  await saveDraft();
}
async function saveProject(){
  if(!fmReady)return false;
  let{id,name}=proj;
  if(!id||name===UNTITLED){name=await askName('Guardar proyecto',name);if(name===null)return false;if(!id)id=newId()}
  try{await storeProject(id,name);toast('Proyecto guardado');renderFilesPanel();return true}
  catch(err){await showError('No se pudo guardar',err);return false}
}
async function saveProjectAs(){
  if(!fmReady)return;
  const name=await askName('Guardar como',(proj.name+' (copia)').slice(0,80));if(name===null)return;
  try{await storeProject(newId(),name);toast('Copia guardada');renderFilesPanel()}
  catch(err){await showError('No se pudo guardar la copia',err)}
}
async function newProject(){
  if(!canSwitch()||!await confirmLeave())return;
  applyProject(blankState());
  proj={id:null,name:UNTITLED};savedSig=currentSig();
  await saveDraft();toast('Proyecto nuevo');
}
async function openProject(id){
  if(!canSwitch()||!await confirmLeave())return;
  setBusy(true,'Abriendo proyecto…');
  try{
    const rec=await dbGet('projects',id);
    if(!rec)throw new Error('El proyecto ya no existe');
    applyProject(await loadStored(rec.data));
    proj={id:rec.id,name:rec.name};savedSig=currentSig();
    setBusy(false);await saveDraft();toast('Proyecto abierto');
  }catch(err){setBusy(false);await showError('No se pudo abrir el proyecto',err)}
}
async function copyStoredProject(id){
  try{
    const rec=await dbGet('projects',id);if(!rec)return;
    const name=await askName('Guardar una copia',(rec.name+' (copia)').slice(0,80));if(name===null)return;
    const now=Date.now();
    await dbTx(['projects'],'readwrite',t=>t.objectStore('projects').put(Object.assign({},rec,{id:newId(),name,created:now,modified:now})));
    toast('Copia guardada');renderFilesPanel();
  }catch(err){showError('No se pudo guardar la copia',err)}
}

async function deleteStoredProject(id){
  if(!canSwitch())return;
  try{
    const rec=await dbGet('projects',id);
    if(!rec){toast('El proyecto ya no existe');renderFilesPanel();return}
    const isOpen=proj.id===id;
    const r=await ask({title:'Eliminar proyecto',msg:`¿Eliminar \"${rec.name}\" definitivamente? Esta acción no se puede deshacer.`+(isOpen?' Es el proyecto abierto: el lienzo quedará como un proyecto nuevo.':''),
      buttons:[['del','Eliminar','fm-danger'],['cancel','Cancelar','sec']]});
    if(r!=='del')return;
    if(fmAutoRun)await fmAutoRun.catch(()=>{}); /* que ningún autoguardado en curso lo vuelva a crear */
    await dbTx(['projects'],'readwrite',t=>t.objectStore('projects').delete(id));
    if(proj.id===id){
      applyProject(blankState());
      proj={id:null,name:UNTITLED};savedSig=currentSig();
      await saveDraft();
    }
    cleanAssets().catch(()=>{});
    toast('Proyecto eliminado');renderFilesPanel();
  }catch(err){showError('No se pudo eliminar el proyecto',err)}
}

/* ---------- Archivo de proyecto descargable (.brickmate) ---------- */
const blobToDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
function dataURLToBlob(u){
  const m=/^data:(image\/[a-z+.-]+);base64,(.*)$/s.exec(u||'');if(!m)throw new Error('El archivo contiene una imagen dañada');
  const bin=atob(m[2]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
  return new Blob([a],{type:m[1]});
}
async function downloadProject(){
  if(!fmReady)return;
  try{
    const{json,used}=serialize(false),name=proj.name,blobs=await encodeAssets(used);
    const parts=[`{"format":"${FILE_FORMAT}","version":${scenes.length>1?FILE_VERSION:1},"name":${JSON.stringify(name)},"data":${JSON.stringify(json)},"assets":{`];
    for(let i=0;i<blobs.length;i++)parts.push((i?',':'')+JSON.stringify(blobs[i][0])+':'+JSON.stringify(await blobToDataURL(blobs[i][1])));
    parts.push('}}');
    const file=(name.replace(/[\\/:*?"<>|]+/g,'').trim()||'proyecto')+'.brickmate';
    save(new Blob(parts,{type:'application/json'}),file);
    toast('Archivo de proyecto descargado');
  }catch(err){showError('No se pudo crear el archivo',err)}
}
/* Un archivo externo no puede inyectar código en la interfaz */
function cleanImported(v,key){
  if(typeof v==='string')return key==='txt'?v:key==='thumb'?(/^data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+$/.test(v)?v:''):v.replace(/[<>"'`;{}\\]/g,'');
  if(Array.isArray(v))return v.map(x=>cleanImported(x,key));
  if(v&&typeof v==='object'){
    if(v instanceof HTMLCanvasElement)return v;
    const o={};Object.keys(v).forEach(k=>{if(k!=='__proto__')o[k]=cleanImported(v[k],k)});return o;
  }
  return v;
}
async function openProjectFile(file){
  if(!canSwitch())return;
  setBusy(true,'Leyendo archivo…');
  try{
    let f;
    try{f=JSON.parse(await file.text())}catch(_){throw new Error('No es un archivo de proyecto de BRICKMATE')}
    if(!f||f.format!==FILE_FORMAT||typeof f.data!=='string'||!f.assets)throw new Error('No es un archivo de proyecto de BRICKMATE');
    if(f.version>FILE_VERSION)throw new Error('El archivo es de una versión más nueva de la aplicación');
    const st=cleanImported(await reviveState(f.data,async id=>Object.prototype.hasOwnProperty.call(f.assets,id)?dataURLToBlob(f.assets[id]):null,false));
    setBusy(false);
    if(!await confirmLeave())return;
    applyProject(st);
    proj={id:null,name:String(f.name||file.name.replace(/\.[^.]+$/,'')).slice(0,80)||UNTITLED};
    savedSig=''; /* todavía no está en la lista: queda pendiente de Guardar */
    await saveDraft();renderFilesPanel();toast('Archivo abierto. Se guardará automáticamente en tu lista');
  }catch(err){setBusy(false);await showError('No se pudo abrir el archivo',err)}
}

/* ---------- Panel Archivos ---------- */
let fmListToken=0,fmSearchQuery='',fmSortMode='recent',fmListView=false,fmDetailId=null;
function syncFilesScreenState(){
  const on=panel==='files';
  const scr=$('fm_screen');
  if(scr)scr.classList.toggle('on',on);
  if(!on)closeProjectDetail();
}
function closeProjectDetail(){
  fmDetailId=null;
  const d=$('fm_detail');
  if(d)d.classList.remove('on');
}
async function openProjectDetail(id){
  try{
    const rec=await dbGet('projects',id);
    if(!rec){toast('El proyecto ya no existe');renderFilesPanel();return}
    fmDetailId=id;
    $('fm_detail_img').src=rec.thumb||'';
    $('fm_detail_title').textContent=rec.name||UNTITLED;
    const modStr=new Date(rec.modified).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'});
    $('fm_detail_sub').textContent=modStr+(rec.id===proj.id?' · Proyecto actual':'');
    const saveBtn=$('fm_detail').querySelector('[data-fda="save"]');
    if(saveBtn)saveBtn.style.display=rec.id===proj.id?'flex':'none';
    $('fm_detail').classList.add('on');
  }catch(err){showError('No se pudo cargar el proyecto',err)}
}
async function renameStoredProject(id){
  try{
    const rec=await dbGet('projects',id);if(!rec)return;
    const name=await askName('Cambiar nombre',rec.name);if(name===null)return;
    const now=Date.now();
    await dbTx(['projects'],'readwrite',t=>t.objectStore('projects').put(Object.assign({},rec,{name,modified:now})));
    if(proj.id===id){proj={id,name};await saveDraft()}
    toast('Nombre actualizado');
    if(fmDetailId===id)await openProjectDetail(id);
    renderFilesPanel();
  }catch(err){showError('No se pudo renombrar el proyecto',err)}
}
async function downloadStoredProject(id){
  if(!fmReady)return;
  if(proj.id===id)return downloadProject();
  try{
    const rec=await dbGet('projects',id);
    if(!rec)throw new Error('El proyecto ya no existe');
    const doc=JSON.parse(rec.data);
    const ids=Array.isArray(rec.assets)?rec.assets:[];
    const parts=[`{"format":"${FILE_FORMAT}","version":${Array.isArray(doc.scenes)&&doc.scenes.length>1?FILE_VERSION:1},"name":${JSON.stringify(rec.name)},"data":${JSON.stringify(rec.data)},"assets":{`];
    let first=true;
    for(const aid of ids){
      const blob=await dbGet('assets',aid);
      if(!blob)continue;
      parts.push((first?'':',')+JSON.stringify(aid)+':'+JSON.stringify(await blobToDataURL(blob)));
      first=false;
    }
    parts.push('}}');
    const file=(rec.name.replace(/[\\/:*?"<>|]+/g,'').trim()||'proyecto')+'.brickmate';
    save(new Blob(parts,{type:'application/json'}),file);
    toast('Archivo de proyecto descargado');
  }catch(err){showError('No se pudo crear el archivo',err)}
}
async function renderFilesPanel(){
  syncFilesScreenState();
  if(panel!=='files')return;
  $('fm_curname').textContent=proj.name;
  updStatus();
  const dot=$('fm_curdot'),st=$('fm_status');
  if(dot&&st){
    dot.className='fm-cur-dot '+(st.classList.contains('ok')?'ok':st.classList.contains('pend')?'pend':st.classList.contains('err')?'err':'');
  }
  const token=++fmListToken,box=$('fm_list');
  box.classList.toggle('list-view',fmListView);
  let list;
  try{list=await dbAll('projects')}
  catch(_){box.innerHTML='<div class="hint">Este navegador no permite guardar proyectos aquí. Usa "Importar .BRICKMATE".</div>';return}
  if(token!==fmListToken)return;
  const q=fmSearchQuery.trim().toLowerCase();
  if(q)list=list.filter(p=>(p.name||'').toLowerCase().includes(q));
  if(fmSortMode==='name')list.sort((a,b)=>(a.name||'').localeCompare(b.name||'','es',{sensitivity:'base'}));
  else list.sort((a,b)=>b.modified-a.modified);
  $('fm_sec_lbl').textContent=q?`Resultados (${list.length})`:(fmSortMode==='name'?'Mis proyectos (A–Z)':'Mis proyectos');
  box.innerHTML=list.map(p=>`<div class="fm-item ${p.id===proj.id?'on':''}" data-id="${esc(p.id)}">
    <div class="fm-thumb-wrap" data-fa="open">
      <div class="fm-thumb"><img src="${esc(p.thumb)}" alt=""></div>
      <span class="fm-type-badge" title="Proyecto BRICKMATE">BM</span>
      <button type="button" class="fm-more-btn" data-fa="menu" title="Opciones del proyecto" aria-label="Opciones del proyecto">
        <svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>
      </button>
    </div>
    <div class="fm-info" data-fa="open">
      <b title="${esc(p.name)}">${esc(p.name)}</b>
      <small>${esc(new Date(p.modified).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'}))}${p.id===proj.id?' · Actual':''}</small>
    </div>
    <button type="button" class="fm-list-more" data-fa="menu" title="Opciones del proyecto" aria-label="Opciones del proyecto">
      <svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>
    </button>
  </div>`).join('')||(q
    ?'<div class="hint">No se encontraron proyectos con ese nombre.</div>'
    :'<div class="hint">Aún no hay proyectos guardados. Pulsa + para crear uno nuevo o Guardar actual.</div>');
}
const _origOpenPanel=openPanel;
openPanel=function(p){
  _origOpenPanel(p);
  syncFilesScreenState();
};
$('afiles').onclick=()=>{openPanel(panel==='files'?null:'files')};
$('fm_status').onclick=()=>openPanel('files');
$('fm_close_screen').onclick=()=>openPanel(null);
$('fm_nav_editor').onclick=()=>openPanel(null);
$('fm_nav_files').onclick=()=>renderFilesPanel();
$('fm_new').onclick=newProject;
$('fm_save').onclick=()=>saveProject();
// Botón de importar desactivado
$('fm_search').oninput=e=>{
  fmSearchQuery=e.target.value;
  $('fm_search_clear').classList.toggle('on',!!fmSearchQuery);
  renderFilesPanel();
};
$('fm_search_clear').onclick=()=>{
  fmSearchQuery='';
  $('fm_search').value='';
  $('fm_search_clear').classList.remove('on');
  renderFilesPanel();
};
$('fm_view_toggle').onclick=()=>{
  fmListView=!fmListView;
  $('fm_view_toggle').classList.toggle('on',fmListView);
  $('fm_view_ico').innerHTML=fmListView
    ?'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
    :'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>';
  renderFilesPanel();
};
$('fm_sort_toggle').onclick=()=>{
  fmSortMode=fmSortMode==='recent'?'name':'recent';
  $('fm_sort_toggle').classList.toggle('on',fmSortMode==='name');
  toast(fmSortMode==='name'?'Ordenado por nombre (A–Z)':'Ordenado por más recientes');
  renderFilesPanel();
};
$('fm_list').onclick=e=>{
  const item=e.target.closest('.fm-item');if(!item)return;
  const id=item.dataset.id;
  const act=e.target.closest('[data-fa]');
  if(act&&act.dataset.fa==='menu'){e.stopPropagation();openProjectDetail(id);return}
  openProject(id);
};
$('fm_detail_close').onclick=closeProjectDetail;
$('fm_detail').onclick=e=>{if(e.target===$('fm_detail'))closeProjectDetail()};
$('fm_detail_rename').onclick=()=>{if(fmDetailId)renameStoredProject(fmDetailId)};
$('fm_detail').querySelectorAll('[data-fda]').forEach(btn=>{
  btn.onclick=async()=>{
    const id=fmDetailId;if(!id)return;
    const act=btn.dataset.fda;
    if(act==='open'){closeProjectDetail();await openProject(id)}
    else if(act==='saveas'){closeProjectDetail();if(proj.id===id)await saveProjectAs();else await copyStoredProject(id)}
    else if(act==='download'){closeProjectDetail();await downloadStoredProject(id)}
    else if(act==='save'){closeProjectDetail();if(proj.id===id)await saveProject()}
    else if(act==='rename'){await renameStoredProject(id)}
    else if(act==='del'){closeProjectDetail();await deleteStoredProject(id)}
  };
});

/* ---------- Arranque: limpia imágenes huérfanas y recupera el último trabajo ---------- */
function cleanAssets(){
  return dbTx(['projects','draft','assets'],'readwrite',t=>{
    const keep=new Set(),add=r=>(r&&r.assets||[]).forEach(i=>keep.add(i));
    const p=t.objectStore('projects').getAll();
    p.onsuccess=()=>{
      p.result.forEach(add);
      const d=t.objectStore('draft').getAll();
      d.onsuccess=()=>{
        d.result.forEach(add);
        const k=t.objectStore('assets').getAllKeys();
        k.onsuccess=()=>k.result.forEach(id=>{if(!keep.has(id))t.objectStore('assets').delete(id)});
      };
    };
  });
}
async function initFiles(){
  setBusy(true,'Recuperando tu trabajo…');
  let draft=null,recovered=false,failed=null;
  try{await openDB();await cleanAssets();draft=await dbGet('draft','current')}
  catch(err){console.error(err);fmNoDB=true}
  if(draft){
    try{
      applyProject(await loadStored(draft.data));
      proj={id:draft.projectId,name:draft.name};savedSig=draft.savedSig;
      /* si el proyecto guardado ya no existe, se trata como nuevo */
      if(proj.id&&!await dbGet('projects',proj.id)){proj.id=null;savedSig=''}
      draftKey=keyFor(currentSig());
      recovered=draft.data!==JSON.stringify(blankState());
    }catch(err){
      console.error(err);failed=err;
      /* se aparta la copia dañada para no sobrescribirla */
      await dbTx(['draft'],'readwrite',t=>t.objectStore('draft').put(draft,'backup-'+Date.now())).catch(()=>{});
    }
  }
  if(!draft||failed){proj={id:null,name:UNTITLED};savedSig=currentSig()}
  fmReady=true;setBusy(false);updStatus();
  if(recovered)toast('Se recuperó tu último trabajo');
  if(failed)showError('No se pudo recuperar el último trabajo',failed);
}

renderAll();
initFiles();
