/* Игра «Ра» · голос в комнате: WebRTC напрямую между игроками, сигналинг через сервер игры.
   Режимы: open — микрофон открыт, vad — включается от голоса, ptt — говоришь, пока держишь кнопку или клавишу V. */
(function () {
  'use strict';
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
  window.RAVoice = function ({ me, send, change }) {
    /* громкость и высота голоса 0…1: по ним пульсирует аватарка */
    const lv = new Map(), buf = new Uint8Array(256), meter = (id, a, live) => { let x = lv.get(id); if (!x) lv.set(id, x = { v: 0, t: .4 }); let r = 0; if (live !== false) { a.getByteTimeDomainData(buf); for (const b of buf) r += (b - 128) ** 2; r = Math.min(1, Math.max(0, Math.sqrt(r / buf.length) - 2.5) / 26); } x.v += (Math.pow(r, .65) - x.v) * (r > x.v ? .55 : .16); if (r > .05) { a.getByteFrequencyData(buf); let s = 0, w = 0; for (let i = 1; i < 60; i++) { s += buf[i]; w += buf[i] * i; } if (s) x.t += (Math.min(1, w / s / 26) - x.t) * .12; } };
    const P = new Map(); let stream = null, ctx = null, an = null, tm = 0, hot = 0, held = false;
    const v = { on: false, muted: false, speaking: false, mode: 'vad', state: id => (P.get(id) || {}).pc ? P.get(id).pc.connectionState : '' };
    const gate = () => { const live = v.on && !v.muted && (v.mode === 'open' || (v.mode === 'ptt' ? held : Date.now() - hot < 450)); if (stream) stream.getAudioTracks().forEach(t => t.enabled = live); return live; };
    const drop = id => { const x = P.get(id); if (!x) return; try { x.pc.close(); } catch (e) { } if (x.au) x.au.srcObject = null; P.delete(id); };
    function peer(id) {
      let x = P.get(id); if (x) return x; const pc = new RTCPeerConnection(ICE); x = { pc, q: [], at: Date.now() }; P.set(id, x);
      stream.getTracks().forEach(t => pc.addTrack(t, stream)); pc.onicecandidate = e => e.candidate && send(id, { ice: e.candidate });
      pc.ontrack = e => { x.au = x.au || new Audio(); x.au.autoplay = true; x.au.srcObject = e.streams[0]; x.au.play().catch(() => { }); try { x.an = ctx.createAnalyser(); x.an.fftSize = 256; ctx.createMediaStreamSource(e.streams[0]).connect(x.an); } catch (e) { } };
      pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) drop(id); change(); }; return x;
    }
    v.members = async list => { // звонит тот, чей логин больше: так двое не звонят друг другу одновременно
      if (!v.on) return; const ids = list.filter(m => m.voice && m.id !== me).map(m => m.id); for (const id of [...P.keys()]) if (!ids.includes(id)) drop(id);
      for (const id of ids) { const x = P.get(id); if (x && x.pc.connectionState !== 'connected' && Date.now() - x.at > 15e3) drop(id); if (!P.has(id) && me > id) { const n = peer(id), o = await n.pc.createOffer(); await n.pc.setLocalDescription(o); send(id, { sdp: n.pc.localDescription }); } }
    };
    v.signal = async s => {
      if (!v.on) return; const d = s.data || {}; try {
        if (d.sdp && d.sdp.type === 'offer') { drop(s.from); const x = peer(s.from); await x.pc.setRemoteDescription(d.sdp); for (const c of x.q.splice(0)) await x.pc.addIceCandidate(c); const a = await x.pc.createAnswer(); await x.pc.setLocalDescription(a); send(s.from, { sdp: x.pc.localDescription }); }
        else if (d.sdp) { const x = P.get(s.from); if (x) { await x.pc.setRemoteDescription(d.sdp); for (const c of x.q.splice(0)) await x.pc.addIceCandidate(c); } }
        else if (d.ice) { const x = P.get(s.from); if (x) { if (x.pc.remoteDescription) await x.pc.addIceCandidate(d.ice); else x.q.push(d.ice); } }
      } catch (e) { console.warn('voice', e); }
    };
    v.join = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); v.on = true; v.muted = false;
      ctx = new (window.AudioContext || window.webkitAudioContext)(); an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream.clone()).connect(an); const b = new Uint8Array(an.fftSize);
      tm = setInterval(() => { an.getByteTimeDomainData(b); let s = 0; for (const x of b) s += (x - 128) ** 2; P.forEach((x, id) => x.an && meter(id, x.an)); const loud = Math.sqrt(s / b.length) > 4.5; if (loud) hot = Date.now(); const sp = gate() && (loud || Date.now() - hot < 300); meter(me, an, sp); if (sp !== v.speaking) { v.speaking = sp; change(); } }, 45); change();
    };
    v.leave = () => { clearInterval(tm); [...P.keys()].forEach(drop); if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => { }); lv.clear(); stream = ctx = null; v.on = v.speaking = held = false; change(); };
    v.level = id => lv.get(id) || null; v.mute = m => { v.muted = m; gate(); change(); }; v.hold = h => { held = h; gate(); }; v.setMode = m => { v.mode = m; gate(); change(); };
    return v;
  };
})();
