// Запуск страницы покупателя на сайте. Готовая страница дома уже содержит разметку и window.SALE; остальные собираются здесь по адресу:
//   ?u=логин&d=id   страница продавца (документ 'page'), ?w=12   работа маркетплейса, ?id=villa&k=house   образец, ?p=id   свой проект из этого браузера
import { html } from './page.js';
import { live } from './live.js';
import { passport } from './facts.js';
const root = document.getElementById('sale'), q = new URLSearchParams(location.search), A = new URL('../', import.meta.url).href, HUB = new URL('../../kupit/', import.meta.url).href, policy = window.DOMP?.root ? window.DOMP.root + 'cabinet/#policy' : '';
async function preset(kind, id) { if (kind === 'cars') { const C = await import('../engine/cars/catalog.js'); if (!C.PRESETS.some(p => p.id === id)) throw 0; return C.preset(id); } if (kind === 'items') { const K = await import('../ui/predmet/kinds.js'), k = K.KINDS.find(k => k.id === id); return { ...K.specOf(k), id }; } const C = await import('../engine/catalog.js'); if (!C.PRESETS.some(p => p.id === id)) throw 0; return C.newProject(id); }
async function main() {
  const S = window.SALE;
  if (S) return live(root.firstElementChild, { ...S, make: async () => (await passport(await preset(S.kind, S.preset), S.kind)).make() }, { prices: S.prices, item: S.kind + ':' + S.preset, page: location.href });
  const D = window.DOMP; let d, o = { policy, page: location.origin + location.pathname + location.search }, kind, author;
  if (q.get('u') && q.get('d')) { if (!D?.openDoc) throw new Error('Страницы продавцов открываются на сайте ra-dar.club/dom'); const r = await D.openDoc('page', q.get('u'), q.get('d')), x = r.data; d = x.project; kind = x.kind; author = r.author; o = { ...o, sale: x.sale || {}, prices: x.prices, item: `page:${q.get('u')}/${q.get('d')}` }; if (!x.sale?.firm) o.sale.firm = author?.name || author?.login || ''; }
  else if (q.get('w')) { if (!D?.workData) throw new Error('Страницы работ маркетплейса пока не открываются. Загляните чуть позже.'); const r = await D.workData(q.get('w')); if (!r.data) throw new Error('Автор не открыл эту работу для просмотра. Её можно посмотреть в маркетплейсе.'); kind = r.kind === 'interior' ? 'house' : r.kind; d = r.data; o = { ...o, sale: { title: r.title, text: r.descr, firm: r.author?.name || r.author?.login }, poster: r.cover?.startsWith('http') ? r.cover : r.cover ? D.api + r.cover : '', work: +r.id, item: 'work:' + r.id }; if (d.sales?.published) o.sale = { ...o.sale, ...d.sales }; delete o.sale.markup; }
  else if (q.get('p')) { let l = []; try { l = JSON.parse(localStorage.getItem('domokroy.v1')) || []; } catch { /* пусто */ } const r = l.find(x => x.id === q.get('p')); if (!r) throw new Error('В этом браузере такого проекта нет.'); d = r.data; o = { ...o, sale: d.sales || {}, demo: 1 }; }
  else if (q.get('id')) { kind = q.get('k') || 'house'; d = await preset(kind, q.get('id')); o.item = kind + ':' + q.get('id'); if (kind === 'house') o.make = A + '?dom=' + encodeURIComponent(q.get('id')) + '#dom'; }
  else return location.replace(HUB);
  const f = await passport(d, kind); document.title = `${o.sale?.title || f.name}: цена, план и состав`; root.innerHTML = html(f, o); live(root.firstElementChild, f, o);
}
main().catch(e => { console.error(e); root.innerHTML = '<div class="sale"><section class="sl-wrap"><h1>Страница не открылась</h1><p class="sl-lead"></p><p style="margin-top:24px"><a class="btn">Смотреть все проекты</a></p></section></div>'; root.querySelector('.sl-lead').textContent = e?.message || 'Возможно, её сняли с публикации или ссылка неполная.'; root.querySelector('a').href = HUB; });
