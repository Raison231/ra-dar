// Голос в игре: напрямую между игроками (WebRTC), а где нельзя или не вышло, через сервер обычными запросами. Основа из «РаДар».
// Без экрана и без three.js. Договор: update-2027/golos-chat.md. Кто в канале и кого слышать, говорит сервер (roster).
import { encode, decode, WORK, SIZE } from './codec.js';
const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }, now = () => Date.now(), IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const WANT = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
/* io: call(действие, данные) → ответ; ear(signal) и say(bytes) → Response; busy(да|нет) голос пошёл через сервер; change() перерисовать */
export class Talk {
  constructor(io) { Object.assign(this, { io, on: false, ch: '', vid: '', listen: false, muted: false, deaf: false, mode: 'open', speaking: false, list: [], direct: false, P: new Map(), M: new Map(), TRY: new Map(), LV: new Map(), vol: new Map(), far: new Map(), gone: new Map(), early: new Map(), need: [], wanted: false, out: [], sending: 0, st: { p: 0, i: 0 }, hot: 0, floor: .004, held: false, buf: new Uint8Array(256) }); this.wake = this.wake.bind(this); }
  static get can() { return !!(globalThis.AudioContext || globalThis.webkitAudioContext) && !!navigator.mediaDevices?.getUserMedia; }
  open() { return this.on && !this.listen && !this.muted && !this.paused && (this.mode === 'open' || (this.mode === 'ptt' ? this.held : now() - this.hot < 900)); }
  gate() { const v = this.open(); this.stream?.getAudioTracks().forEach(t => { t.enabled = v; }); return v; }
  live(id) { const x = this.P.get(id); return !!x?.live && x.pc.connectionState === 'connected'; }
  state(id) { return !this.on ? '' : this.live(id) ? 'p2p' : this.ear?.ok && this.M.has(id) ? 'server' : 'wait'; }
  level(id) { return this.LV.get(id)?.v || 0; }

  /* ---------- войти: звать прямо из нажатия, иначе Safari не даст звук ---------- */
  async join(ch, vid) {
    if (!this.on) await this.start(); this.ch = ch; this.need = ['?']; /* в новом канале просим голоса заново */ try { const r = await this.io.call('join', { ch, vid: vid || this.vid || undefined, muted: this.muted || this.listen, deaf: this.deaf, priv: this.priv }); this.vid = r.vid; } catch (e) { this.leave(1); throw e; } this.say(1); this.io.change();
  }
  async start() {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext, c = this.ctx = new C(); c.resume().catch(() => {}); this.listen = false; let err = null;
    try { this.stream = await navigator.mediaDevices.getUserMedia(WANT); } catch (e) { err = e; this.listen = true; this.stream = null; } // без микрофона можно слушать
    if (this.ctx !== c) { this.stream?.getTracks().forEach(t => t.stop()); throw new Error('Вход в голос отменён'); } if (c.state !== 'running') c.resume().catch(() => {});
    this.an = c.createAnalyser(); this.an.fftSize = 512; this.zero = c.createGain(); this.zero.gain.value = 0; this.zero.connect(c.destination);
    try { const u = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); this.work = true; const e = this.node = new AudioWorkletNode(c, 'dk-ear', { numberOfOutputs: 1 }), lp = this.lp = c.createBiquadFilter(); lp.frequency.value = 7000; lp.connect(e); e.connect(this.zero); e.port.onmessage = m => this.heard(m.data); } catch (e) { console.warn('голос: звуковой поток', e.message); this.work = false; }
    if (this.ctx !== c) throw new Error('Вход в голос отменён'); this.mic(); this.on = true; this.why = err ? (err.name === 'NotAllowedError' ? 'Микрофон не разрешён: вы слышите других, но вас не слышно. Разрешите микрофон для этого сайта в настройках браузера и войдите в голос ещё раз.' : 'Микрофон не найден: вы слышите других, но вас не слышно.') : '';
    for (const n of ['pointerdown', 'pointerup', 'touchend']) addEventListener(n, this.wake, true); document.addEventListener('visibilitychange', this.wake); const b = new Float32Array(this.an.fftSize); this.tm = setInterval(() => this.tick(b), 50); this.gate();
  }
  mic() { this.src?.disconnect(); this.src = null; this.copy?.getTracks().forEach(t => t.stop()); if (!this.stream) return; this.copy = this.stream.clone(); this.copy.getTracks().forEach(t => { t.enabled = true; }); this.src = this.ctx.createMediaStreamSource(this.copy); this.src.connect(this.an); if (this.lp) this.src.connect(this.lp); const t = this.stream.getAudioTracks()[0]; if (t) t.onended = () => { if (!this.paused) this.again(); }; }
  /* звонок, Siri или диктовка забрали микрофон: берём его снова и подставляем в те же соединения */
  async again() { if (!this.on || this.listen || this.ag) return; this.ag = true; try { const s = await navigator.mediaDevices.getUserMedia(WANT); if (!this.on) return s.getTracks().forEach(t => t.stop()); this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = s; this.mic(); const t = s.getAudioTracks()[0]; for (const x of this.P.values()) for (const q of x.pc.getSenders()) await q.replaceTrack(t).catch(() => {}); this.gate(); } catch (e) { console.warn('голос: микрофон не вернулся', e.message); } finally { this.ag = false; } }
  /* пока человек диктует просьбу игре, друзья её не слышат. На айфоне микрофон один на всех, его надо отпустить */
  pause(v) { if (!this.on || !!this.paused === v) return; this.paused = v; this.gate(); if (IOS && this.stream) { if (v) { this.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.copy?.getTracks().forEach(t => t.stop()); } else this.again(); } this.io.change(); }
  leave(quiet) {
    if (!this.ctx) return; const c = this.ctx; if (this.on && !quiet) { this.say(0); this.io.call('leave').catch(() => {}); } clearInterval(this.tm); clearTimeout(this.rt); for (const n of ['pointerdown', 'pointerup', 'touchend']) removeEventListener(n, this.wake, true); document.removeEventListener('visibilitychange', this.wake); for (const id of [...this.P.keys()]) this.drop(id); this.hush(); for (const id of [...this.M.keys()]) this.unM(id);
    for (const s of [this.stream, this.copy]) s?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = this.copy = this.src = this.lp = this.node = null; this.ctx = null; setTimeout(() => c.close().catch(() => {}), quiet ? 0 : 350); this.TRY.clear(); this.LV.clear(); this.early.clear(); this.gone.clear(); this.list = []; this.need = []; this.out = []; this.on = this.speaking = this.held = this.paused = this.wanted = false; this.ch = ''; this.io.busy(false); this.io.change();
  }
  /* короткий звук входа и выхода */
  say(up) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, g = c.createGain(); g.connect(c.destination); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .3); [up ? 440 : 587, up ? 660 : 392].forEach((f, i) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t + i * .1); o.stop(t + i * .1 + .14); }); }
  wake() { if (!this.ctx) return; if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); for (const x of this.P.values()) if (x.au?.paused) x.au.play().catch(() => {}); const t = this.stream?.getAudioTracks()[0]; if (!document.hidden && t && !this.paused && (t.readyState === 'ended' || t.muted)) { clearTimeout(this.wt); this.wt = setTimeout(() => { if (this.stream?.getAudioTracks()[0] === t && (t.readyState === 'ended' || t.muted)) this.again(); }, 1500); } }
  set(k, v) { this[k] = v; this.gate(); if (['muted', 'deaf', 'priv'].includes(k) && this.on) { this.io.call('set', { muted: this.muted || this.listen, deaf: this.deaf, priv: !!this.priv }).catch(() => {}); for (const id of this.ids()) this.mix(id); this.plan(); } this.io.change(); }
  hold(v) { if (this.held === v) return; if (v) { clearTimeout(this.ht); this.held = true; this.hot = now(); this.gate(); this.io.change(); } else { clearTimeout(this.ht); this.ht = setTimeout(() => { this.held = false; this.gate(); this.io.change(); }, 180); } }

  /* ---------- громкость: своя для каждого человека и по расстоянию ---------- */
  gain(id) { const m = this.list.find(x => x.vid === id); return this.deaf || !m || m.hush || (m.muted && !this.live(id)) ? 0 : (this.vol.get(m.uid) ?? 1) * (this.far.get(id) ?? 1); }
  volume(uid, v) { this.vol.set(uid, v); for (const m of this.list) if (m.uid === uid) this.mix(m.vid); }
  dist(id, g) { const o = this.far.get(id) ?? 1; if (Math.abs(o - g) < .02 && (g > 0) === (o > 0)) return; this.far.set(id, g); this.mix(id); }
  mix(id) {
    const g = Math.min(1.5, this.gain(id)), m = this.M.get(id), x = this.P.get(id), on = !!x?.live; if (m) m.g.gain.setTargetAtTime(on ? 0 : g, this.ctx.currentTime, .05);
    if (!x?.au) return; /* Safari на айфоне не меняет громкость у проигрывателя: там промежуточная громкость идёт через звуковой граф */
    const node = x.g && g > .02 && (IOS ? g < .98 || g > 1.02 : g > 1.02); x.au.muted = !on || !!node || g < .02; if (!IOS) x.au.volume = Math.min(1, g); if (x.g) x.g.gain.setTargetAtTime(on && node ? g : 0, this.ctx.currentTime, .05);
  }
  ids() { return this.list.filter(m => m.vid !== this.vid).map(m => m.vid); }

  /* ---------- кто в канале ---------- */
  roster(m) {
    if (!this.on) return; this.list = m.list; this.direct = m.direct; const ids = new Set(this.ids()), t = now(); for (const id of [...this.P.keys()]) { if (ids.has(id) && this.may(id)) this.gone.delete(id); else if (ids.has(id) || t - (this.gone.get(id) || (this.gone.set(id, t), t)) > 4000) { this.drop(id); this.gone.delete(id); this.TRY.delete(id); } } this.plan(); this.ring(); for (const id of ids) this.mix(id); this.io.change();
  }
  may(id) { const m = this.list.find(x => x.vid === id); return !!m && this.direct && !this.priv && !m.priv && !!globalThis.RTCPeerConnection && !globalThis.DK_RELAY; }
  plan() {
    if (!this.on) return; const need = this.ids().filter(id => !this.live(id) && !this.deaf); this.wanted = !this.listen && this.list.some(m => m.vid !== this.vid && m.need.includes(this.vid)); for (const id of [...this.M.keys()]) if (!need.includes(id)) this.unM(id);
    if (this.work) for (const id of need) if (!this.M.has(id)) { const c = this.ctx, n = new AudioWorkletNode(c, 'dk-mouth', { numberOfInputs: 0, outputChannelCount: [1] }), lp = c.createBiquadFilter(), an = c.createAnalyser(), g = c.createGain(); lp.frequency.value = 7000; an.fftSize = 256; n.connect(lp); lp.connect(an); lp.connect(g); g.gain.value = this.gain(id); g.connect(c.destination); this.M.set(id, { n, lp, an, g, got: 0 }); }
    if (need.slice().sort().join() !== this.need.slice().sort().join()) { this.need = need; this.io.call('set', { need }).catch(() => { this.need = ['?']; }); } if (this.M.size && !this.ear) this.hear(); else if (!this.M.size) this.hush(); this.io.busy(this.M.size > 0 || this.wanted);
  }
  unM(id) { const m = this.M.get(id); if (!m) return; this.M.delete(id); m.n.port.postMessage(0); m.n.disconnect(); m.lp.disconnect(); m.g.disconnect(); }

  /* ---------- напрямую ---------- */
  /* звонит тот, чей номер больше, так двое не звонят друг другу одновременно */
  ring() {
    for (const id of this.ids()) { if (!this.may(id)) continue; const x = this.P.get(id), t = now(); if (this.vid < id) { if (x && !x.live && t - x.at > 4e4) this.drop(id); continue; } const q = this.TRY.get(id) || { n: 0, at: 0 }; if (x && (x.live || t - x.at < 14e3)) continue; if (x) this.drop(id); if (t - q.at < ([0, 14e3, 3e4][q.n] ?? 9e4)) continue; this.TRY.set(id, { n: q.n + 1, at: t }); this.offer(id); }
  }
  sig(id, d) { this.io.call('sig', { to: id, d }).catch(() => {}); }
  async offer(id) { try { const x = this.peer(id, this.vid + now().toString(36)); await x.pc.setLocalDescription(await x.pc.createOffer()); this.sig(id, { call: x.call, sdp: x.pc.localDescription.toJSON() }); } catch (e) { console.warn('голос', e.message); } }
  drop(id) { const x = this.P.get(id); if (!x) return; this.P.delete(id); clearInterval(x.tm); try { x.pc.close(); } catch { /* закрыто */ } x.ms?.disconnect(); x.g?.disconnect(); if (x.au) { x.au.pause(); x.au.srcObject = null; } }
  peer(id, call) {
    this.drop(id); const pc = new RTCPeerConnection(ICE), x = { pc, call, q: [], at: now(), live: false, n: 0, miss: 0 }; this.P.set(id, x); if (this.stream) this.stream.getTracks().forEach(t => pc.addTrack(t, this.stream)); else pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = e => { if (e.candidate) this.sig(id, { call, ice: e.candidate.toJSON() }); };
    pc.ontrack = e => { const s = e.streams[0] || new MediaStream([e.track]), a = x.au ||= new Audio(); a.autoplay = true; a.playsInline = true; a.muted = true; a.srcObject = s; a.play().catch(() => {}); try { const c = this.ctx; x.ms?.disconnect(); x.ms = c.createMediaStreamSource(s); x.an = c.createAnalyser(); x.an.fftSize = 256; x.ms.connect(x.an); x.g = c.createGain(); x.g.gain.value = 0; x.ms.connect(x.g); x.g.connect(c.destination); } catch (q) { console.warn('голос: измеритель', q.message); } this.mix(id); };
    /* прямой путь рабочий, только когда по нему правда идёт звук; до этого играет серверный. Собеседник без микрофона ничего не шлёт, ему хватает соединения */
    x.tm = setInterval(async () => { if (pc.connectionState !== 'connected') return; let n = 0; try { (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && (r.kind || r.mediaType) === 'audio') n = r.packetsReceived || 0; }); } catch { n = x.n + 9; } if (this.P.get(id) !== x) return; const ok = n > x.n + 3 || !x.au; x.n = n; x.miss = ok ? 0 : x.miss + 1; const v = ok || (x.live && x.miss < 6); if (v !== x.live) { x.live = v; if (v) this.TRY.delete(id); else this.drop(id); this.plan(); this.mix(id); this.io.change(); } }, 1000);
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && this.P.get(id) === x) this.drop(id); this.plan(); this.io.change(); }; return x;
  }
  async signal(id, d) {
    if (!this.on || !d) return; const flush = async x => { for (const c of x.q.splice(0)) await x.pc.addIceCandidate(c).catch(() => {}); }; try {
      if (d.sdp?.type === 'offer') { if (!this.may(id) || this.vid > id) return; const x = this.peer(id, d.call); await x.pc.setRemoteDescription(d.sdp); x.q.push(...(this.early.get(d.call) || [])); this.early.delete(d.call); await flush(x); await x.pc.setLocalDescription(await x.pc.createAnswer()); return this.sig(id, { call: d.call, sdp: x.pc.localDescription.toJSON() }); }
      const x = this.P.get(id); if (!x || x.call !== d.call) { if (d.ice) this.early.set(d.call, [...(this.early.get(d.call) || []), d.ice]); if (this.early.size > 12) this.early.delete(this.early.keys().next().value); return; }
      if (d.sdp) { if (x.pc.signalingState === 'have-local-offer') { await x.pc.setRemoteDescription(d.sdp); await flush(x); } } else if (d.ice) { if (x.pc.remoteDescription) await x.pc.addIceCandidate(d.ice); else x.q.push(d.ice); }
    } catch (e) { console.warn('голос', e.message); }
  }

  /* ---------- через сервер ---------- */
  async hear() {
    const e = this.ear = { ctl: new AbortController(), ok: false, at: now() }, dec = new TextDecoder(); while (this.ear === e) {
      try { const r = await this.io.ear(e.ctl.signal); if (!r.ok || !r.body) throw new Error(r.status); const rd = r.body.getReader(); let b = new Uint8Array(0); e.ok = true; e.at = now(); this.io.change();
        for (;;) { const { value, done } = await rd.read(); if (done || this.ear !== e) break; e.at = now(); const n = new Uint8Array(b.length + value.length); n.set(b); n.set(value, b.length); b = n; while (b.length >= 2) { const L = b[0] << 8 | b[1]; if (b.length < 2 + L) break; if (L) { const k = b[2], id = dec.decode(b.subarray(3, 3 + k)), m = this.M.get(id); if (m && !this.live(id)) for (let i = 3 + k; i + SIZE <= 2 + L; i += SIZE) { const f = decode(b.slice(i, i + SIZE)); m.got++; m.n.port.postMessage(f, [f.buffer]); } } b = b.slice(2 + L); } }
      } catch { /* повторим ниже */ } if (this.ear === e) { e.ok = false; this.io.change(); await new Promise(f => setTimeout(f, 900)); } }
  }
  hush() { const e = this.ear; this.ear = null; e?.ctl.abort(); }
  heard(f) { if (!this.wanted || !this.open() || now() - this.hot > 900) return; this.out.push(encode(f, this.st)); this.pump(); }
  /* один запрос за раз, накопленное уходит вместе; отстали больше чем на секунду, старое выбрасываем */
  async pump() { if (this.sending || !this.out.length) return; if (this.out.length > 8) this.out.splice(0, this.out.length - 4); const L = this.out.splice(0, 8), b = new Uint8Array(L.length * SIZE); L.forEach((x, i) => b.set(x, i * SIZE)); this.sending = 1; try { await this.io.say(b); } catch { /* сеть моргнула */ } this.sending = 0; if (this.on) this.pump(); }

  /* ---------- громкость речи: светится тот, кто говорит ---------- */
  meter(id, a, live) { let x = this.LV.get(id), r = 0; if (!x) this.LV.set(id, x = { v: 0 }); if (live && a) { a.getByteTimeDomainData(this.buf); const n = Math.min(this.buf.length, a.fftSize); for (let i = 0; i < n; i++) r += (this.buf[i] - 128) ** 2; r = Math.min(1, Math.max(0, Math.sqrt(r / n) - 1.2) / 24) ** .65; } x.v += (r - x.v) * (r > x.v ? .55 : .16); if (x.v < .01) x.v = 0; }
  tick(b) {
    let s = 0; if (this.stream) { this.an.getFloatTimeDomainData(b); for (const x of b) s += x * x; } const r = Math.sqrt(s / b.length); this.floor += (r - this.floor) * (r < this.floor ? .2 : .004); if (r > Math.max(.006, Math.min(.02, this.floor * 2.6))) this.hot = now(); // порог сам подстраивается под шум вокруг
    for (const m of this.list) if (m.vid !== this.vid) { const x = this.P.get(m.vid), q = this.M.get(m.vid); this.meter(m.vid, this.live(m.vid) ? x.an : q?.an, this.gain(m.vid) > 0 || this.far.get(m.vid) === undefined); } const sp = this.gate() && now() - this.hot < 300; this.meter(this.vid, this.an, sp); if (sp !== this.speaking) { this.speaking = sp; this.io.change(); }
    if (this.ear && now() - this.ear.at > 15e3) { this.hush(); this.plan(); } if (now() - (this.rg || 0) > 2000) { this.rg = now(); this.ring(); if (this.need[0] === '?') this.plan(); const t = now(); for (const [id, q] of this.gone) if (t - q > 4000) { this.gone.delete(id); this.drop(id); } }
  }
  debug() { return { p2p: [...this.P].map(([k, x]) => [k, x.pc.connectionState, x.live]), server: [...this.M].map(([k, m]) => [k, m.got]), wanted: this.wanted, need: this.need, ch: this.ch }; }
}
