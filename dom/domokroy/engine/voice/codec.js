// Сжатие голоса для пути через сервер: IMA ADPCM, 16 кГц, 4 бита на отсчёт, куски по 120 мс. Взято из «РаДар» (game/voice.js). Каждый кусок читается сам по себе.
export const RATE = 16000, PACK = 1920, SIZE = 3 + PACK / 2;
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
const next = (st, c) => { const s = STEP[st.i]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2; st.p = Math.max(-32768, Math.min(32767, st.p + (c & 8 ? -d : d))); st.i = Math.max(0, Math.min(88, st.i + IDX[c & 7])); return st.p; };
export function encode(f, st) {
  const o = new Uint8Array(3 + (f.length >> 1)); new DataView(o.buffer).setInt16(0, st.p); o[2] = st.i;
  for (let k = 0; k < f.length; k++) { let d = Math.max(-1, Math.min(1, f[k])) * 32767 - st.p, s = STEP[st.i], c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } s >>= 1; if (d >= s) { c |= 2; d -= s; } s >>= 1; if (d >= s) c |= 1; next(st, c); o[3 + (k >> 1)] |= k & 1 ? c << 4 : c; }
  return o;
}
export function decode(b) { const st = { p: new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(0), i: Math.min(88, b[2]) }, o = new Float32Array((b.length - 3) * 2); for (let k = 0; k < o.length; k++) o[k] = next(st, k & 1 ? b[3 + (k >> 1)] >> 4 : b[3 + (k >> 1)] & 15) / 32768; return o; }
/* звуковой поток браузера: ear отдаёт микрофон кусками, mouth играет пришедшее с запасом на неровную сеть */
export const WORK = `
class Ear extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/${RATE};this.t=0;this.s=0;this.n=0;this.o=new Float32Array(${PACK});this.k=0}
process(i){const a=i[0][0];if(a)for(const x of a){this.s+=x;this.n++;this.t++;if(this.t>=this.r){this.t-=this.r;this.o[this.k++]=this.s/this.n;this.s=this.n=0;if(this.k===${PACK}){this.port.postMessage(this.o);this.k=0}}}return true}}
class Mouth extends AudioWorkletProcessor{constructor(){super();this.r=${RATE}/sampleRate;this.b=new Float32Array(${RATE * 2});this.w=0;this.p=0;this.on=false;this.need=${RATE * .2};this.g=0;this.live=true;this.port.onmessage=e=>{const d=e.data;if(d===0){this.live=false;return}const L=this.b.length;for(const x of d)this.b[this.w++%L]=x;if(this.w-this.p>this.need+${RATE * .6})this.p=this.w-this.need}}
process(_,o){const a=o[0][0],L=this.b.length;for(let i=0;i<a.length;i++){const q=this.w-this.p;if(!this.on){if(q>=this.need||(q>0&&++this.g>sampleRate*.35)){this.on=true;this.g=0}}
if(this.on&&q<2){this.on=false;this.g=0;this.need=Math.min(${RATE * .5},this.need+${RATE * .03})}if(this.on){const f=Math.floor(this.p),k=this.p-f;a[i]=this.b[f%L]*(1-k)+this.b[(f+1)%L]*k;this.p+=this.r}else a[i]=0}return this.live}}
registerProcessor('dk-ear',Ear);registerProcessor('dk-mouth',Mouth);`;
