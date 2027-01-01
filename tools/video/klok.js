/* own clock: everything in the page (timers, frames, css animations, sound) follows it */
(()=>{
const rp=performance.now.bind(performance),rST=setTimeout.bind(window),t00=Date.now();
let V=0,frozen=false,last=rp(),id=1,rec=null;
const T=new Map();let RF=new Map();
performance.now=()=>V;Date.now=()=>t00+V;
let s=+(new URLSearchParams(location.search).get('seed')||7);
Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
window.setTimeout=(f,d=0,...a)=>{T.set(++id,{f,a,at:V+Math.max(0,+d||0)});return id};
window.setInterval=(f,d=0,...a)=>{const e=Math.max(4,+d||0);T.set(++id,{f,a,at:V+e,ev:e});return id};
window.clearTimeout=window.clearInterval=i=>{T.delete(i)};
window.requestAnimationFrame=f=>{RF.set(++id,f);return id};
window.cancelAnimationFrame=i=>{RF.delete(i)};
const AN=new Map();
const anims=()=>{
  if(!frozen)return;
  for(const a of document.getAnimations()){
    let o=AN.get(a);
    if(!o){try{a.pause()}catch(e){continue}o={t:V,c:+(a.currentTime||0)};AN.set(a,o)}
    const c=o.c+(V-o.t),e=a.effect?a.effect.getComputedTiming().endTime:Infinity;
    try{if(c>=e){AN.delete(a);a.finish()}else a.currentTime=c}catch(x){}
  }
};
const tick=async dt=>{
  const to=V+dt;
  for(let n=0;n<4000;n++){
    let k=null,b=null;
    for(const[i,o]of T)if(o.at<=to&&(!b||o.at<b.at)){k=i;b=o}
    if(!b)break;
    V=Math.max(V,b.at);
    if(b.ev)b.at=V+b.ev;else T.delete(k);
    try{b.f(...b.a)}catch(e){console.error(e)}
    await null;
  }
  V=to;anims();
  const q=RF;RF=new Map();
  for(const f of q.values())try{f(V)}catch(e){console.error(e)}
  await new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)});
  anims();
};
(async function live(){if(frozen)return;const n=rp();await tick(Math.min(60,n-last));last=n;rST(live,8)})();
window.__freeze=()=>{frozen=true;anims()};
window.__step=async ms=>{await tick(ms/2);await tick(ms/2)};
/* sound: offline context on the same clock */
const R=OfflineAudioContext,SR=44100;let C=null;
const now=()=>rec==null?0:Math.max(0,(V-rec)/1000);
window.AudioContext=window.webkitAudioContext=function(){
  if(C)return C;
  C=new R(2,SR*30,SR);
  Object.defineProperty(C,'currentTime',{get:now});
  Object.defineProperty(C,'state',{get:()=>'running'});
  C.resume=C.suspend=C.close=()=>Promise.resolve();
  return C;
};
for(const K of [AudioBufferSourceNode,AudioScheduledSourceNode]){
  if(!Object.hasOwn(K.prototype,'start'))continue;
  const st=K.prototype.start;
  K.prototype.start=function(t,...a){if(rec==null)return;return st.call(this,t==null?now():Math.max(t,now()),...a)};
}
const sp=AudioScheduledSourceNode.prototype.stop;
AudioScheduledSourceNode.prototype.stop=function(t){if(rec==null)return;try{return sp.call(this,t==null?now():t)}catch(e){}};
window.__rec=()=>{rec=V};
window.__wav=async(sec,hard)=>{
  if(!C)return'';
  const b=await C.startRendering(),n=Math.floor(sec*SR),o=new Int16Array(n*2),l=b.getChannelData(0),r=b.getChannelData(1);
  let pk=.01;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(l[i]),Math.abs(r[i]));window.__pk=pk;const q=hard?hard*32767:29200/pk;for(let i=0;i<n;i++){o[i*2]=Math.max(-32768,Math.min(32767,l[i]*q));o[i*2+1]=Math.max(-32768,Math.min(32767,r[i]*q))}
  const u=new Uint8Array(o.buffer);let z='';
  for(let i=0;i<u.length;i+=32768)z+=String.fromCharCode(...u.subarray(i,i+32768));
  return btoa(z);
};
})();
