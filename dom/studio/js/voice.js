// Встроенный русский диктор: Piper (VITS) + espeak-ng, всё считается в браузере.
const ORT=new URL('../vendor/ort.js',import.meta.url).href;
export const VOICES={denis:'Денис',dmitri:'Дмитрий'};
const url=f=>new URL('../voice/'+f,import.meta.url).href;
let ort,phon,data;const sess={};

async function bytes(names,onProg){
  const out=[];let got=0;
  for(const n of names){
    const r=await fetch(url(n));if(!r.ok)throw new Error('Не загрузился файл голоса '+n+' ('+r.status+')');
    const rd=r.body.getReader();for(;;){const {done,value}=await rd.read();if(done)break;out.push(value);got+=value.length;onProg?.(got)}
  }
  const u=new Uint8Array(got);let o=0;for(const c of out){u.set(c,o);o+=c.length}return u;
}
function script(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Не загрузился модуль произношения'));document.head.append(s)})}

export async function load(voice,onProg){
  if(sess[voice])return;
  if(!ort){
    ort=await import(ORT);
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmBinary=(await bytes(['ort.wasm'],b=>onProg?.(b/54e6))).buffer;
  }
  if(!phon){
    await script(url('phonemize.js'));phon=window.createPiperPhonemize;
    data={d:(await bytes(['phonemize.bin'],b=>onProg?.((11.8e6+b)/54e6))).buffer,w:(await bytes(['phonemize.wasm'])).buffer};
  }
  const m=await bytes([voice+'-0.bin',voice+'-1.bin'],b=>onProg?.(Math.min(.99,(22e6+b)/54e6)));
  sess[voice]=await ort.InferenceSession.create(m,{executionProviders:['wasm']});
  onProg?.(1);
}
async function ids(text){
  let res;const lines=[];
  const mod=await phon({print:s=>lines.push(s),printErr:()=>{},wasmBinary:data.w,
    getPreloadedPackage:()=>data.d,locateFile:f=>url(f.endsWith('.data')?'phonemize.bin':'phonemize.wasm')});
  try{mod.callMain(['-l','ru','--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])}catch(e){if(!lines.length)throw e}
  res=JSON.parse(lines[0]);return res.phoneme_ids;
}
/* Числа и единицы диктор читает по-человечески */
const pl=(n,a,b,c)=>n%10==1&&n%100!=11?a:n%10>1&&n%10<5&&(n%100<10||n%100>20)?b:c;
const UNITS=[[/(\d)\s*[×xх]\s*(?=\d)/g,'$1 на '],[/\s*(м²|м2)/g,' квадратных метров'],[/м³|м3/g,' кубометров'],[/(\d+)\s*мм(?![а-яё])/g,(m,n)=>n+pl(n,' миллиметр',' миллиметра',' миллиметров')],[/(\d+)\s*см(?![а-яё])/g,(m,n)=>n+pl(n,' сантиметр',' сантиметра',' сантиметров')],[/(\d+(?:[.,]\d+)?)\s*м(?![а-яё])/g,(m,n)=>n+(/[.,]/.test(n)?' метра':pl(n,' метр',' метра',' метров'))],[/%/g,' процентов'],[/₽/g,' рублей'],[/№/g,'номер '],[/3D|3д/gi,'три-дэ'],[/A-frame/gi,'эй-фрейм'],[/Fusion\s*360/gi,'фьюжн триста шестьдесят']];
export function speakable(t){for(const [a,b] of UNITS)t=t.replace(a,b);return t.replace(/[«»"“”]/g,'').replace(/\s+/g,' ').trim()}

export async function synth(text,voice='denis',rate=1){
  await load(voice);
  const parts=speakable(text).match(/[^.!?…]+[.!?…]*/g)||[];const chunks=[];
  for(const p of parts){
    if(!/[\p{L}\d]/u.test(p))continue;
    const id=await ids(p.trim());
    const r=await sess[voice].run({input:new ort.Tensor('int64',BigInt64Array.from(id.map(BigInt)),[1,id.length]),
      input_lengths:new ort.Tensor('int64',BigInt64Array.from([BigInt(id.length)]),[1]),
      scales:new ort.Tensor('float32',Float32Array.from([.5,1/rate,.333]),[3])});
    chunks.push(r.output?.data||Object.values(r)[0].data,new Float32Array(3300));
    await new Promise(r=>setTimeout(r));
  }
  const n=chunks.reduce((a,c)=>a+c.length,0),pcm=new Float32Array(n);let o=0,mx=.01;
  for(const c of chunks){pcm.set(c,o);o+=c.length}
  for(const v of pcm)mx=Math.max(mx,Math.abs(v));for(let i=0;i<n;i++)pcm[i]*=.85/mx;
  return {pcm,rate:22050};
}
