// Прямая связь между игроками (WebRTC): движение и правки идут мимо сервера. Сервер только знакомит игроков. Нет прямого пути: всё идёт через сервер.
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }], RTC = () => globalThis.RTCPeerConnection, now = () => performance.now(), NEAR = 8;
export class Peers {
  /* net: on(), me, players; signal(to, data) через сервер; got(pid, msg) пришло напрямую */
  constructor(net, signal, got) { this.net = net; this.signal = signal; this.got = got; this.M = new Map(); this.on = !!RTC(); this.t = this.on ? setInterval(() => this.tick(), 1000) : 0; }
  ok(id) { const p = this.M.get(id); return !!p && p.up && now() - p.pong < 3200; }
  ms(id) { return this.ok(id) ? Math.round(this.M.get(id).ms) : null; }
  get n() { let n = 0; for (const id of this.M.keys()) if (this.ok(id)) n++; return n; }
  /* все, кто сейчас в мире, на прямой связи: серверу хватит редких отметок */
  get full() { for (const [id, p] of this.net.players) if (!p.away && !this.ok(id)) return false; return this.net.players.size > 0; }
  send(m, fast) { if (!this.M.size) return; const s = JSON.stringify(m); if (s.length > 60000) return; for (const [id, p] of this.M) { const c = fast ? p.f : p.r; if (!this.ok(id) || c?.readyState !== 'open' || (fast && c.bufferedAmount > 20000)) continue; try { c.send(s); } catch { /* уйдёт через сервер */ } } }
  tick() {
    const N = this.net, T = now(), P = N.players; for (const id of [...this.M.keys()]) if (!P.has(id) || !N.p2p(id)) this.drop(id);
    /* в большом мире напрямую соединяемся с ближайшими, остальные идут через сервер */
    const me = N.me.s?.p, far = id => { const a = N.at(id)?.p; return me && a ? Math.hypot(a[0] - me[0], a[2] - me[2]) : 1e3; }, L = [...P.keys()].filter(id => N.p2p(id) && !P.get(id).away); if (L.length > NEAR) { L.sort((a, b) => far(a) - far(b)); const out = [...this.M.keys()].filter(id => far(id) > 80 && L.indexOf(id) >= NEAR); if (this.M.size >= NEAR && out.length) this.drop(out.sort((a, b) => far(b) - far(a))[0]); }
    for (const id of L) { const p = this.M.get(id); if (!p) { if (N.me.id < id && this.M.size < NEAR) this.start(id, 0); continue; } if (p.up) { try { p.f.send('{"q":' + Math.round(T) + '}'); } catch { /* ниже заметим тишину */ } } const quiet = p.up ? T - p.pong > 9000 : T - p.at > 12000; if (quiet && N.me.id < id && T - p.at > Math.min(60000, 12000 * 2 ** p.n)) this.start(id, p.n + 1); }
  }
  make(id, n) {
    this.drop(id); const pc = new (RTC())({ iceServers: ICE }), p = { pc, n, at: now(), up: false, pong: 0, ms: 0, q: [], rem: false }; this.M.set(id, p); p.f = pc.createDataChannel('f', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }); p.r = pc.createDataChannel('r', { negotiated: true, id: 1 });
    pc.onicecandidate = e => { if (e.candidate && this.M.get(id) === p) this.signal(id, { c: e.candidate.toJSON() }); }; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') p.up = false; };
    const open = () => { if (p.f.readyState === 'open' && p.r.readyState === 'open') { p.up = true; p.pong = now(); p.n = 0; try { p.f.send('{"q":' + Math.round(now()) + '}'); } catch { /* повторит tick */ } this.net.emit('link', { id, via: 'p2p' }); } };
    const msg = e => { if (typeof e.data !== 'string' || e.data.length > 70000 || this.M.get(id) !== p) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; if (typeof m.q === 'number') { try { p.f.send('{"w":' + m.q + '}'); } catch { /* закрылось */ } return; } if (typeof m.w === 'number') { const d = now() - m.w; if (d >= -1 && d < 9000) { p.pong = now(); p.ms = p.ms ? p.ms * .7 + d * .3 : d; } return; } this.got(id, m); };
    for (const c of [p.f, p.r]) { c.onopen = open; c.onmessage = msg; c.onclose = () => { p.up = false; }; } return p;
  }
  async start(id, n) { const p = this.make(id, n); try { await p.pc.setLocalDescription(await p.pc.createOffer()); this.signal(id, { o: p.pc.localDescription.sdp }); } catch (e) { console.warn('прямая связь', e); } }
  async signalIn(id, d) {
    if (!this.on || !this.net.p2p(id) || !d) return; if (d.o && !this.M.has(id) && this.M.size >= NEAR + 4) return; let p = this.M.get(id); try {
      if (d.o) { if (this.net.me.id < id) return; p = this.make(id, 0); await p.pc.setRemoteDescription({ type: 'offer', sdp: d.o }); p.rem = true; await p.pc.setLocalDescription(await p.pc.createAnswer()); this.signal(id, { a: p.pc.localDescription.sdp }); } else if (!p) return; else if (d.a) { if (p.pc.signalingState !== 'have-local-offer') return; await p.pc.setRemoteDescription({ type: 'answer', sdp: d.a }); p.rem = true; } else if (d.c) { if (!p.rem) { p.q.push(d.c); return; } await p.pc.addIceCandidate(d.c); return; }
      for (const c of p.q.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); } catch (e) { console.warn('прямая связь', e.message); }
  }
  drop(id) { const p = this.M.get(id); if (!p) return; this.M.delete(id); p.up = false; try { p.pc.close(); } catch { /* уже закрыто */ } }
  reset() { for (const id of [...this.M.keys()]) this.drop(id); }
  close() { clearInterval(this.t); for (const id of [...this.M.keys()]) this.drop(id); }
}
