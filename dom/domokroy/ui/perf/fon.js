// Тяжёлый счёт в фоне: сборка домов не останавливает кадр. Если фон не открылся, считаем на странице, как раньше.
class Crew {
  constructor(url) { this.url = url; this.P = new Map(); this.n = 0; }
  start() { return this.ok ||= new Promise(r => { let w = null; const no = () => { clearTimeout(t); w?.terminate(); this.w = null; for (const q of this.P.values()) q[1](Error('фон')); this.P.clear(); r(0); }, t = setTimeout(no, 12000); try { w = this.w = new Worker(this.url, { type: 'module' }); w.onmessage = e => { const d = e.data; if (d.ok) { clearTimeout(t); return r(1); } const q = this.P.get(d.n); this.P.delete(d.n); d.e ? q?.[1](Object.assign(Error(d.e), { job: 1 })) : q?.[0](d.r); }; w.onerror = e => { e.preventDefault?.(); no(); }; } catch { no(); } }); }
  async run(m) { if (!await this.start() || !this.w) return null; const n = ++this.n; return new Promise((a, b) => { this.P.set(n, [a, b]); this.w.postMessage({ n, m }); }); }
}
// Оболочки и внутренности в разных потоках: долгая расстановка мебели не задерживает новые дома
const url = () => new URL('../../engine/perf/housejob.js', import.meta.url); let A = null, B = null;
export const shellBg = m => (A ||= new Crew(url())).run({ k: 'shell', ...m }).catch(e => { if (e.job) throw e; return null; });
export const insideBg = m => (B ||= new Crew(url())).run({ k: 'inside', ...m }).catch(() => null);
