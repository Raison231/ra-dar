// Телефон: контакты из игры (помощник и другие жители), с которыми можно переписываться и говорить. Без экрана и без three.js.
// Договор: update-2027/telefon.md. Порядок загрузки не важен: контакт ждёт телефон, телефон ждёт контакт.
const B = new WeakMap(), ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* память закрыта */ } } };
export const KEEP = 60;
/* книга одного мира: L контакты, on слушатели (что, контакт, данные) */
export function book(net) { let b = B.get(net); if (!b) { b = { L: new Map(), F: new Set(), emit(k, c, d) { for (const f of [...b.F]) try { f(k, c, d); } catch (e) { console.error('телефон', e); } }, on(f) { b.F.add(f); return () => b.F.delete(f); } }; B.set(net, b); } return b; }
/* def: { id, n, role, color, pic, hi, on(), status(), say(text, { call }), pick(), hang(), acts(), act(id) } */
export function line(net, def) {
  const b = book(net), key = `dk.phone.${net.me?.uid || 'me'}.${def.id}`, c = { ...def, log: ls.get(key), busy: false }; b.L.get(c.id)?.h.off(); b.L.set(c.id, c);
  c.save = () => { if (c.log.length > KEEP) c.log.splice(0, c.log.length - KEEP); ls.set(key, c.log); };
  c.put = (t, o = {}) => { const m = { t: String(t).slice(0, 1000), at: Date.now(), ...o }; c.log.push(m); c.save(); b.emit('msg', c, m); return m; };
  /* человек написал или сказал → ответ строкой (уже в переписке) */
  c.ask = async (t, o = {}) => {
    const q = o.call ? { call: 1 } : {}; c.put(t, { me: 1, ...q }); if (!c.say) return ''; c.busy = true; b.emit('set', c); let r = ''; try { r = await c.say(String(t), { call: !!o.call }); } catch (e) { console.error('телефон', e); r = 'Не расслышал. Повторите, пожалуйста.'; }
    c.busy = false; b.emit('set', c); const a = typeof r === 'string' ? { t: r } : r || {}; if (a.t) c.put(a.t, { ...(a.acts ? { acts: a.acts } : {}), ...q }); return a.t || '';
  };
  c.clear = () => { c.log = []; c.save(); b.emit('set', c); };
  c.h = {
    write(t, o = {}) { c.put(t, o.acts ? { acts: o.acts } : {}); },
    ring: t => new Promise(f => { if (!b.F.size) { c.put(t || 'Звонил вам'); return f(false); } b.emit('ring', c, { t, f }); }),
    set(f) { Object.assign(c, f); b.emit('set', c); }, typing(v) { c.busy = !!v; b.emit('set', c); },
    off() { if (b.L.get(c.id) === c) { b.L.delete(c.id); b.emit('off', c); } },
  };
  if (!c.log.length && c.hi) c.put(c.hi, { seen: 1 }); b.emit('add', c); return c.h;
}
