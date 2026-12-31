// Звук: собственный генератор музыки и эффектов, голос, приглушение музыки под речь. Итог — один AudioBuffer.
import {timeline} from './engine.js';
export const MUSIC={drive:'Энергично',warm:'Тепло',calm:'Спокойно',tense:'Интрига',own:'Свой трек',none:'Без музыки'};
const M={drive:{bpm:118,ch:[[45,52,57,60],[41,48,53,57],[48,55,60,64],[43,50,55,59]],k:1,h:1,arp:1},warm:{bpm:92,ch:[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,57,59]],k:.6,h:.5,arp:1},calm:{bpm:72,ch:[[50,57,62,66],[47,54,59,62],[43,50,55,59],[45,52,57,61]],k:0,h:0,arp:.6},tense:{bpm:104,ch:[[40,47,52,55],[40,47,53,56],[38,45,50,53],[40,47,52,56]],k:.8,h:.35,arp:.5}};
const hz=m=>440*2**((m-69)/12);
export async function mix(P,voices={},own=null,rate=44100,track=null){
  const tl=timeline(P,voices),D=Math.max(1,tl.total),c=new OfflineAudioContext(2,Math.ceil(D*rate),rate),out=c.createDynamicsCompressor();out.threshold.value=-8;out.connect(c.destination);
  const mus=c.createGain(),fx=c.createGain(),vo=c.createGain();fx.gain.value=P.sfx===false?0:.5;vo.gain.value=1.15;for(const g of[mus,fx,vo])g.connect(out);
  const nb=c.createBuffer(1,rate*2,rate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const lvl=P.vol??.5;mus.gain.setValueAtTime(lvl,0);
  for(const {sc,t0} of tl){const v=voices[sc.id];if(!v)continue;const b=c.createBuffer(1,v.pcm.length,v.rate);b.copyToChannel(v.pcm,0);const s=c.createBufferSource();s.buffer=b;s.connect(vo);s.start(t0+.12);
    mus.gain.setTargetAtTime(lvl*.32,Math.max(0,t0),.08);mus.gain.setTargetAtTime(lvl,t0+v.dur+.15,.2)}
  if(track){const s=c.createBufferSource();s.buffer=track;s.connect(vo);s.start(0);mus.gain.setValueAtTime(lvl*.35,0)}
  mus.gain.setTargetAtTime(0,Math.max(0,D-.7),.2);
  const noise=(t,d,f,q,g,type='bandpass',f2)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const b=c.createBiquadFilter();b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+d);const a=c.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+d*.25);a.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(b).connect(a);s.start(t);s.stop(t+d+.05);return a};
  const tone=(t,d,f,g,type,to,cut)=>{const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);const a=c.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.008);a.gain.exponentialRampToValueAtTime(.0008,t+d);if(cut){const b=c.createBiquadFilter();b.frequency.value=cut;o.connect(b).connect(a)}else o.connect(a);a.connect(to);o.start(t);o.stop(t+d+.05);return o};
  const m=M[P.music];
  if(P.music==='own'&&own){const s=c.createBufferSource();s.buffer=own;s.loop=true;s.connect(mus);s.start(0)}
  else if(m){const b=60/m.bpm,bar=b*4;for(let t=0,i=0;t<D;t+=bar,i++){const ch=m.ch[i%4];
      for(const n of ch)for(const dt of[-4,5]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=hz(n+12);o.detune.value=dt;const f=c.createBiquadFilter();f.frequency.setValueAtTime(420,t);f.frequency.linearRampToValueAtTime(900,t+bar/2);f.frequency.linearRampToValueAtTime(420,t+bar);const a=c.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.028,t+.5);a.gain.setValueAtTime(.028,t+bar-.3);a.gain.linearRampToValueAtTime(0,t+bar+.25);o.connect(f).connect(a).connect(mus);o.start(t);o.stop(t+bar+.3)}
      for(let k=0;k<8;k++){const q=t+k*b/2;if(m.arp&&q<D)tone(q,.5,hz(ch[[0,2,1,3,2,3,1,2][k]]+24),.07*m.arp,'triangle',mus);if(m.h&&q<D)noise(q,.05,8000,.7,.07*m.h*(k%2?1:.5),'highpass').connect(mus)}
      for(let k=0;k<4;k++){const q=t+k*b;if(q>=D)break;if(m.k&&(m.k>=1||k%2===0)){const o=tone(q,.28,130,.5*m.k,'sine',mus);o.frequency.exponentialRampToValueAtTime(42,q+.12)}if(m.k&&k%2)noise(q,.14,1900,.8,.16*m.k).connect(mus)}
      tone(t,b*1.8,hz(ch[0]),.2,'triangle',mus,500);tone(t+b*2.5,b*1.3,hz(ch[0]),.15,'triangle',mus,500)}}
  tl.forEach(({sc,t0,d},i)=>{if(i){const s=sc.trans||'cut';if(s!=='cut')noise(Math.max(0,t0-.12),.42,500,1.2,s==='whip'?.6:.4,'bandpass',s==='flash'?5000:2600).connect(fx);else tone(t0,.09,190,.3,'sine',fx)}
    if(sc.type==='build')for(let k=0;k<Math.min(60,d*7);k++){const t=t0+k/7+.05;if(t<t0+d*.86){tone(t,.07,260+(k*73%5)*40,.32,'triangle',fx);noise(t,.03,2600,1,.25).connect(fx)}}
    if(sc.type==='real'){const v=sc.view,kz=sc.loc==='kazbegi',inn=['window','living','bed','indoor','round'].includes(v),wetS=!kz&&['hook','layer','final','ask'].includes(v)&&!(v==='layer'&&sc.layer<6);
      const loop=(f,q,g,type,lfo)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;s.loopStart=(i*.37)%1;const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const a=c.createGain();a.gain.setValueAtTime(0,t0);a.gain.linearRampToValueAtTime(g,t0+.25);a.gain.setValueAtTime(g,Math.max(t0+.26,t0+d-.2));a.gain.linearRampToValueAtTime(0,t0+d+.1);if(lfo){const o=c.createOscillator(),z=c.createGain();o.frequency.value=lfo;z.gain.value=g*.45;o.connect(z).connect(a.gain);o.start(t0);o.stop(t0+d)}s.connect(b).connect(a).connect(fx);s.start(t0);s.stop(t0+d+.12)};
      if(kz&&!inn){loop(sc.season==='winter'||v==='weather'?620:480,2.2,v==='weather'?.3:.13,'bandpass',.23);if(v==='weather')loop(1500,3,.12,'bandpass',.41);if(v==='river')loop(1700,.5,.2,'bandpass',.6)}if(inn&&kz)for(let k=0;k<d*5;k++)noise(t0+(k*.618%1)*d,.02,3000+k%5*500,2,.1).connect(fx);
      if(!kz&&['bay','sights','dawn','dayrun'].includes(v))for(let k=0;k<d/1.1;k++){const t=t0+.3+k*1.1+(k*.618%1)*.5;if(t<t0+d-.3)for(const j of[0,.17]){const o=tone(t+j,.16,1500+k%3*160,.045,'triangle',fx);o.frequency.exponentialRampToValueAtTime(980+k%3*90,t+j+.15)}}
      if(!kz&&!inn&&!(v==='layer'&&sc.layer<4))loop(420,.4,.2,'lowpass',.17);if(wetS)loop(5200,.3,.085,'highpass');
      if(v==='night'){loop(900,.8,.05,'bandpass',3);for(let k=0;k<d*6;k++)noise(t0+(k*.618%1)*d,.02,3000+k%5*500,2,.16).connect(fx)}
      if(['piles','frames','skin','form'].includes(v))for(let k=0;k<Math.min(60,d*6);k++){const t=t0+k/6+.08;if(t<t0+d*.85){tone(t,.08,170+(k*73%5)*34,.26,'triangle',fx);noise(t,.03,v==='piles'?3600:2100,1,.2).connect(fx)}}
      if(v==='explode'||v==='cut')noise(t0+.05,1.1,260,1,.55,'bandpass',1900).connect(fx);
      if(v==='hook')noise(t0+Math.max(0,d-1.5),1.3,1900,1,.5,'bandpass',260).connect(fx);
      if(v==='layer'){tone(t0,.5,523*2**([0,2,4,7,9,12,14,16][sc.layer|0]/12),.2,'sine',fx);noise(t0,1.2,700,.9,.2,'bandpass',4200).connect(fx)}
      if(v==='forms')for(const k of[.12,.34,.58,.68])noise(t0+k*d,.7,400,1,.4,'bandpass',2200).connect(fx)}
    if(sc.type==='saw'){const o=c.createOscillator(),a=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(140,t0);f.frequency.value=1500;a.gain.setValueAtTime(0,t0);for(let k=0;k<d*3;k++){const t=t0+k/3;a.gain.linearRampToValueAtTime(.05,t+.05);o.frequency.linearRampToValueAtTime(210,t+.15);a.gain.linearRampToValueAtTime(.02,t+.3);o.frequency.linearRampToValueAtTime(150,t+.32)}a.gain.linearRampToValueAtTime(0,t0+d);o.connect(f).connect(a).connect(fx);o.start(t0);o.stop(t0+d);noise(t0,d,3400,.8,.12).connect(fx)}
    if(sc.type==='spec')for(let k=0;k<Math.min(12,d*4);k++)tone(t0+k*d*.6/12,.04,1500,.12,'square',fx,3000);
    if(sc.type==='cad')for(let k=0;k<d*2;k++)noise(t0+k/2+.1,.025,3800,2,.3).connect(fx);
    if(sc.type==='explode')noise(t0+.05,.7,300,1,.5,'bandpass',1800).connect(fx);
    if(sc.type==='variants'){const n=sc.list?.length||8;for(let k=1;k<n;k++)tone(t0+k*d/n,.1,420+k*40,.25,'triangle',fx)}});
  return c.startRendering();
}
