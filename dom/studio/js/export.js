// Экспорт: каждый кадр рисуется заново в полном размере и кодируется прямо в браузере.
import * as MB from '../vendor/mediabunny.js';
import {timeline,FORMATS,fill} from './engine.js';
let aac;
export async function render(P,eng,voices,buffer,{onProg,signal,scale=1,prep}={}){
  const [w,h]=FORMATS[P.format].map(v=>Math.round(v*scale/2)*2),D=timeline(P,voices).total,fps=P.fps,N=Math.round(D*fps),br=Math.round(w*h*fps*.13);
  let codec=null;for(const c of['avc','hevc','vp9','av1'])if(await MB.canEncodeVideo(c,{width:w,height:h,bitrate:br}).catch(()=>false)){codec=c;break}
  if(!codec)throw new Error('Этот браузер не умеет кодировать видео. Откройте студию в свежем Chrome или Edge на компьютере.');
  if(!(await MB.canEncodeAudio('aac').catch(()=>false))&&!aac){const m=await import('../vendor/aac.js');m.registerAacEncoder();aac=true}
  const audio=await MB.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:buffer.sampleRate,bitrate:192e3}).catch(()=>false)?'aac':'opus';
  const out=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:'in-memory'}),target:new MB.BufferTarget()}),vs=new MB.CanvasSource(eng.cv,{codec,bitrate:br,keyFrameInterval:2}),as=new MB.AudioBufferSource({codec:audio,bitrate:192e3});
  out.addVideoTrack(vs,{frameRate:fps});out.addAudioTrack(as);eng.frame({...P,res:scale},0,voices);await out.start();
  const t0=performance.now();
  try{await as.add(buffer);
    for(let i=0;i<N;i++){if(signal?.aborted)throw new DOMException('Экспорт остановлен','AbortError');const t=i/fps;if(prep)await prep(t);eng.frame({...P,res:scale},t,voices);await vs.add(t,1/fps);if(i%5===0){onProg?.((i+1)/N,(performance.now()-t0)/(i+1)*(N-i-1)/1000);await new Promise(r=>setTimeout(r))}}
    await out.finalize()}catch(e){await out.cancel().catch(()=>{});throw e}
  return{blob:new Blob([out.target.buffer],{type:'video/mp4'}),codec,audio,w,h,D};
}
const tc=t=>{const m=Math.round(t*1000);return[3600000,60000,1000].map((d,i)=>String(Math.floor(m/d)%(i?60:100)).padStart(2,'0')).join(':')+','+String(m%1000).padStart(3,'0')};
export function srt(P,voices,house){let n=0;return timeline(P,voices).flatMap(({sc,t0,d})=>{const s=fill(sc.voice,house(sc)).trim();if(!s)return[];const dur=voices[sc.id]?.dur||Math.max(.8,d-.35),W=s.split(/\s+/),G=[];for(let i=0;i<W.length;i+=6)G.push(W.slice(i,i+6).join(' '));const L=G.reduce((a,g)=>a+g.length,0);let a=0;return G.map(g=>{const x=t0+a/L*dur;a+=g.length;return`${++n}\n${tc(x)} --> ${tc(t0+a/L*dur)}\n${g}\n`})}).join('\n')}
export function shotlist(P,voices,house,names){return`# ${P.title}\n\n${P.series?'Сериал: '+P.series+', серия '+P.ep+'\n\n':''}| Время | Кадр | Текст в кадре | Речь |\n|---|---|---|---|\n`+timeline(P,voices).map(({sc,t0,d})=>`| ${t0.toFixed(1)}–${(t0+d).toFixed(1)} | ${names[sc.type]}${sc.shot?': '+sc.shot:''} | ${fill(sc.text||sc.big,house(sc))} | ${fill(sc.voice,house(sc))} |`).join('\n')+'\n'}
export function csv(st){const q=s=>'"'+String(s).replace(/"/g,'""')+'"';return'\ufeff'+['Деталь;Материал;Длина, мм;Ширина, мм;Толщина, мм;Кол-во;Объём, м³',...st.list.map(r=>[q(r.name),q(r.mat),...r.dims,r.n,r.vol.toFixed(3).replace('.',',')].join(';'))].join('\r\n')}
