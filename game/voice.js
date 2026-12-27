/* Игра «Ра» · голос в комнате. Два пути, выбираются сами для каждой пары игроков:
   1) напрямую между браузерами (WebRTC), знакомство через сервер игры;
   2) через сервер сайта по обычному HTTPS, пока прямого соединения нет или если сеть его не пускает.
   Поэтому слышно сразу после входа и в любой сети, где открывается сам сайт.
   Режимы: open — микрофон открыт, vad — включается от голоса, ptt — говоришь, пока держишь кнопку или клавишу V. */
(function () {
  'use strict';
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] }, RATE = 16000, PACK = 1920; // 120 мс

  /* IMA ADPCM: 4 бита на отсчёт, 64 кбит/с. Каждый пакет несёт своё состояние, потеря одного не портит остальные */
  const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
  const next = (st, c) => { const s = STEP[st.i]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2; st.p = Math.max(-32768, Math.min(32767, st.p + (c & 8 ? -d : d))); st.i = Math.max(0, Math.min(88, st.i + IDX[c & 7])); return st.p; };
  function encode(f, st) {
    const o = new Uint8Array(3 + (f.length >> 1)); new DataView(o.buffer).setInt16(0, st.p); o[2] = st.i;
    for (let k = 0; k < f.length; k++) { let d = Math.max(-1, Math.min(1, f[k])) * 32767 - st.p, s = STEP[st.i], c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } s >>= 1; if (d >= s) { c |= 2; d -= s; } s >>= 1; if (d >= s) c |= 1; next(st, c); o[3 + (k >> 1)] |= k & 1 ? c << 4 : c; }
    return o;
  }
  function decode(b) { const st = { p: new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(0), i: Math.min(88, b[2]) }, o = new Float32Array((b.length - 3) * 2); for (let k = 0; k < o.length; k++) o[k] = next(st, k & 1 ? b[3 + (k >> 1)] >> 4 : b[3 + (k >> 1)] & 15) / 32768; return o; }

  /* звуковой поток браузера: ear отдаёт микрофон кусками по 120 мс на 16 кГц, mouth играет пришедшее с запасом на неровную сеть */
  const WORK = `
class Ear extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/${RATE};this.t=0;this.s=0;this.n=0;this.o=new Float32Array(${PACK});this.k=0}
process(i){const a=i[0][0];if(a)for(const x of a){this.s+=x;this.n++;this.t++;if(this.t>=this.r){this.t-=this.r;this.o[this.k++]=this.s/this.n;this.s=this.n=0;if(this.k===${PACK}){this.port.postMessage(this.o);this.k=0}}}return true}}
class Mouth extends AudioWorkletProcessor{constructor(){super();this.r=${RATE}/sampleRate;this.b=new Float32Array(${RATE * 2});this.w=0;this.p=0;this.on=false;this.need=${RATE * .2};this.g=0;this.port.onmessage=e=>{const d=e.data,L=this.b.length;for(const x of d)this.b[this.w++%L]=x;if(this.w-this.p>this.need+${RATE * .6})this.p=this.w-this.need}}
process(_,o){const a=o[0][0],L=this.b.length;for(let i=0;i<a.length;i++){const q=this.w-this.p;if(!this.on){if(q>=this.need||(q>0&&++this.g>sampleRate*.35)){this.on=true;this.g=0}}
if(this.on&&q<2){this.on=false;this.g=0;this.need=Math.min(${RATE * .5},this.need+${RATE * .03})}if(this.on){const f=Math.floor(this.p),k=this.p-f;a[i]=this.b[f%L]*(1-k)+this.b[(f+1)%L]*k;this.p+=this.r}else a[i]=0}return true}}
registerProcessor('ra-ear',Ear);registerProcessor('ra-mouth',Mouth);`;

  window.RAVoice = function ({ me, send, change, link }) {
    /* громкость и высота голоса 0…1: по ним пульсирует аватарка */
    const lv = new Map(), buf = new Uint8Array(256), meter = (id, a, live) => { let x = lv.get(id); if (!x) lv.set(id, x = { v: 0, t: .4 }); let r = 0; if (live !== false) { a.getByteTimeDomainData(buf); for (const b of buf) r += (b - 128) ** 2; r = Math.min(1, Math.max(0, Math.sqrt(r / buf.length) - 1.2) / 24); } x.v += (Math.pow(r, .65) - x.v) * (r > x.v ? .55 : .16); if (r > .05) { a.getByteFrequencyData(buf); let s = 0, w = 0; for (let i = 1; i < 60; i++) { s += buf[i]; w += buf[i] * i; } if (s) x.t += (Math.min(1, w / s / 26) - x.t) * .12; } };
    const P = new Map(), M = new Map(), TRY = new Map(); // прямые соединения; голоса через сервер; когда и сколько раз пробовали напрямую
    let stream = null, ctx = null, an = null, tm = 0, hot = 0, held = false, floor = .004, list = [], ear = null, wanted = false, out = [], sending = 0, st = { p: 0, i: 0 };
    const direct = id => { const x = P.get(id); return !!x && x.pc.connectionState === 'connected' && x.live; };
    const v = { on: false, muted: false, speaking: false, mode: 'open', need: [], state: id => !v.on ? '' : direct(id) ? 'connected' : M.has(id) && ear && ear.ok ? 'relay' : 'connecting' };
    const open = () => v.on && !v.muted && (v.mode === 'open' || (v.mode === 'ptt' ? held : Date.now() - hot < 900));
    const gate = () => { const live = open(); if (stream) stream.getAudioTracks().forEach(t => t.enabled = live); return live; };
    const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); P.forEach(x => x.au && x.au.paused && x.au.play().catch(() => { })); };

    /* ---------- напрямую ---------- */
    const drop = id => { const x = P.get(id); if (!x) return; P.delete(id); clearInterval(x.tm); try { x.pc.close(); } catch (e) { } if (x.au) x.au.srcObject = null; };
    function peer(id, call) {
      drop(id); const pc = new RTCPeerConnection(ICE), x = { pc, call, q: [], at: Date.now(), live: false }; P.set(id, x); stream.getTracks().forEach(t => pc.addTrack(t, stream));
      pc.onicecandidate = e => e.candidate && send(id, { call, ice: e.candidate });
      pc.ontrack = e => { x.au = x.au || new Audio(); x.au.autoplay = true; x.au.muted = !x.live; x.au.srcObject = e.streams[0]; x.au.play().catch(() => { }); try { x.an = ctx.createAnalyser(); x.an.fftSize = 256; ctx.createMediaStreamSource(e.streams[0]).connect(x.an); } catch (e) { } };
      /* прямой путь считаем рабочим, только когда по нему правда идёт звук: до этого играет серверный */
      x.tm = setInterval(async () => { if (pc.connectionState !== 'connected') return; let n = 0; try { (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && (r.kind || r.mediaType) === 'audio') n = r.packetsReceived || 0; }); } catch (e) { n = 99; } const ok = n > (x.n || 0) + 3; x.n = n; x.miss = ok ? 0 : (x.miss || 0) + 1; const live = ok || (x.live && x.miss < 8); if (live !== x.live) { x.live = live; if (x.au) x.au.muted = !live; TRY.delete(id); plan(); change(); } }, 1000);
      pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && P.get(id) === x) { drop(id); } plan(); change(); }; return x;
    }
    const flush = async x => { for (const c of x.q.splice(0)) await x.pc.addIceCandidate(c).catch(() => { }); }, early = new Map(); // адреса, пришедшие раньше самого звонка
    v.signal = async s => {
      if (!v.on || v.listen) return; const d = s.data || {}, id = s.from; try {
        if (d.sdp && d.sdp.type === 'offer') { const x = peer(id, d.call); await x.pc.setRemoteDescription(d.sdp); x.q.push(...(early.get(d.call) || [])); early.delete(d.call); await flush(x); await x.pc.setLocalDescription(await x.pc.createAnswer()); send(id, { call: d.call, sdp: x.pc.localDescription }); return; }
        const x = P.get(id); if (!x || x.call !== d.call) { if (d.ice) early.set(d.call, [...(early.get(d.call) || []), d.ice]); if (early.size > 12) early.delete(early.keys().next().value); return; }
        if (d.sdp) { if (x.pc.signalingState === 'have-local-offer') { await x.pc.setRemoteDescription(d.sdp); await flush(x); } } else if (d.ice) { if (x.pc.remoteDescription) await x.pc.addIceCandidate(d.ice); else x.q.push(d.ice); }
      } catch (e) { console.warn('voice', e); }
    };

    /* ---------- через сервер ---------- */
    async function listen() {
      const e = ear = { ctl: new AbortController(), ok: false, at: Date.now() };
      while (ear === e) {
        try {
          const r = await link.ear(e.ctl.signal); if (!r.ok || !r.body) throw new Error(r.status); const rd = r.body.getReader(); let b = new Uint8Array(0); e.ok = true; e.at = Date.now(); change();
          for (; ;) { const { value, done } = await rd.read(); if (done || ear !== e) break; e.at = Date.now(); const n = new Uint8Array(b.length + value.length); n.set(b); n.set(value, b.length); b = n;
            for (; b.length >= 2;) { const L = b[0] << 8 | b[1]; if (b.length < 2 + L) break; if (L) { const k = b[2], id = new TextDecoder().decode(b.subarray(3, 3 + k)), m = M.get(id); if (m && !direct(id)) { const f = decode(b.slice(3 + k, 2 + L)); m.got++; m.node.port.postMessage(f, [f.buffer]); } } b = b.slice(2 + L); } }
        } catch (x) { }
        if (ear === e) { e.ok = false; change(); await new Promise(ok => setTimeout(ok, 900)); }
      }
    }
    const hush = () => { const e = ear; ear = null; if (e) e.ctl.abort(); };
    /* кого слушать через сервер и нужен ли кому-то мой голос оттуда */
    function plan() {
      if (!v.on) return; const ids = list.filter(m => m.voice && m.id !== me).map(m => m.id); v.need = ids.filter(id => !direct(id)); wanted = !v.listen && list.some(m => m.id !== me && (m.need || []).includes(me));
      for (const [id, m] of M) if (!v.need.includes(id)) { m.node.disconnect(); m.lp.disconnect(); M.delete(id); }
      if (ctx && v.work) for (const id of v.need) if (!M.has(id)) { const node = new AudioWorkletNode(ctx, 'ra-mouth', { numberOfInputs: 0, outputChannelCount: [1] }), lp = ctx.createBiquadFilter(), a = ctx.createAnalyser(); lp.frequency.value = 7000; a.fftSize = 256; node.connect(lp); lp.connect(a); lp.connect(ctx.destination); M.set(id, { node, lp, an: a, got: 0 }); }
      if (M.size && !ear) listen(); else if (!M.size && ear) hush();
    }
    /* не больше двух запросов сразу; если сеть отстала, старое выбрасываем: в разговоре важнее «сейчас» */
    async function pump() { if (sending > 1 || !out.length) return; if (out.length > 4) out.splice(0, out.length - 2); sending++; try { await link.say(out.shift()); } catch (e) { } sending--; pump(); }
    const heard = f => { if (!v.on || !wanted || !open() || Date.now() - hot > 900) return; out.push(encode(f, st)); pump(); };

    v.members = async l => { // напрямую звонит тот, чей логин больше: так двое не звонят друг другу одновременно
      list = l; if (!v.on) return; const ids = l.filter(m => m.voice && m.id !== me).map(m => m.id); for (const id of [...P.keys()]) if (!ids.includes(id)) { drop(id); TRY.delete(id); }
      plan(); if (!window.RTCPeerConnection || window.RA_GAME_RELAY || v.listen) return;
      for (const id of ids) { const x = P.get(id); if (me < id) { if (x && !x.live && Date.now() - x.at > 40e3) drop(id); continue; } const t = TRY.get(id) || { n: 0, at: 0 }; if (x && (x.live || Date.now() - x.at < 14e3)) continue; if (x) drop(id); if (Date.now() - t.at < [0, 14e3, 30e3][t.n] || t.n > 2 && Date.now() - t.at < 9e4) continue;
        TRY.set(id, { n: t.n + 1, at: Date.now() }); try { const n = peer(id, me + Date.now().toString(36)); await n.pc.setLocalDescription(await n.pc.createOffer()); send(id, { call: n.call, sdp: n.pc.localDescription }); } catch (e) { console.warn('voice', e); } }
    };
    v.join = async listen => { // listen — зритель: слышит игроков через сервер, микрофон не нужен
      v.listen = !!listen;
      /* звук включаем внутри самого нажатия, иначе Safari оставит его спящим и микрофон будет «молчать» */
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => { });
      if (!listen) try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { ctx.close().catch(() => { }); ctx = null; throw e; }
      if (ctx.state !== 'running') ctx.resume().catch(() => { });
      const c = ctx, mic = listen ? null : c.createMediaStreamSource(stream.clone()); an = c.createAnalyser(); an.fftSize = 512; if (mic) mic.connect(an);
      try { const u = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); if (listen) { v.work = true; throw 0; } const e = new AudioWorkletNode(c, 'ra-ear', { numberOfOutputs: 1 }), lp = c.createBiquadFilter(), z = c.createGain(); lp.frequency.value = 7000; z.gain.value = 0; mic.connect(lp); lp.connect(e); e.connect(z); z.connect(c.destination); e.port.onmessage = m => heard(m.data); v.work = true; } catch (e) { if (e) { console.warn('voice worklet', e); v.work = false; } }
      if (ctx !== c) return; v.on = true; v.muted = false; const b = new Float32Array(an.fftSize); addEventListener('pointerdown', wake); document.addEventListener('visibilitychange', wake);
      tm = setInterval(() => { an.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; const r = Math.sqrt(s / b.length); floor += (r - floor) * (r < floor ? .2 : .004); /* порог сам подстраивается под шум комнаты */ const loud = r > Math.max(.006, Math.min(.02, floor * 2.6)); if (loud) hot = Date.now();
        P.forEach((x, id) => x.live && x.an && meter(id, x.an)); M.forEach((x, id) => meter(id, x.an)); const sp = !listen && gate() && Date.now() - hot < 300; meter(me, an, sp); if (sp !== v.speaking) { v.speaking = sp; change(); } if (ear && Date.now() - ear.at > 15e3) { hush(); plan(); } }, 45); gate(); change();
    };
    v.leave = () => { clearInterval(tm); removeEventListener('pointerdown', wake); document.removeEventListener('visibilitychange', wake); [...P.keys()].forEach(drop); hush(); M.clear(); TRY.clear(); out = []; v.need = []; wanted = false; if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => { }); lv.clear(); stream = ctx = null; v.on = v.speaking = held = v.listen = false; change(); };
    v.level = id => lv.get(id) || null; v.mute = m => { v.muted = m; gate(); change(); }; v.hold = h => { held = h; gate(); }; v.setMode = m => { v.mode = m; gate(); change(); }; v.debug = () => ({ direct: [...P].map(([k, x]) => [k, x.pc.connectionState, x.live]), relay: [...M].map(([k, m]) => [k, m.got]), wanted, need: v.need });
    return v;
  };
  window.RAVoice.codec = { encode, decode };
})();
