/* РаДар · маркетплейс возможностей: общие правила сервера и страниц. Сферы (названия те же, что в кабинете), валюты, комиссия, проверки полей */
(function (root) {
  'use strict';
  const CATS = [['it', 'IT и сайты', '#8FD3FF'], ['design', 'Дизайн', '#C9A6FF'], ['promo', 'Маркетинг', '#FF9A5C'], ['estate', 'Недвижимость', '#8EE3B4'], ['beauty', 'Красота и барбершоп', '#E88FB4'], ['food', 'Еда и рестораны', '#FFC46B'], ['study', 'Обучение', '#9DB2FF'], ['psy', 'Психология и коучинг', '#CDBBFF'], ['health', 'Здоровье и спорт', '#7BE0A6'], ['travel', 'Туризм', '#7FE0DA'], ['make', 'Производство', '#D9B48A'], ['money', 'Финансы', '#E8C27A'], ['art', 'Творчество', '#FF8A8A'], ['other', 'Другое', '#C9C2B6']].map(([id, n, c]) => ({ id, n, c }));
  const CUR = { EUR: '€', USD: '$', GEL: '₾', BYN: 'Br', RUB: '₽' }, MODES = { fix: 'Точная цена', from: 'Цена от', ask: 'По договорённости' };
  const byCat = Object.fromEntries(CATS.map(c => [c.id, c])), cents = n => Math.round((+n + Number.EPSILON) * 100) / 100, fee = (sum, pct) => cents(sum * pct / 100);
  const num = n => { const [a, b] = cents(n).toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, '\u202f') + (b === '00' ? '' : ',' + b); }, cash = (n, cur) => `${num(n)}\u00a0${CUR[cur] || cur}`;
  const price = x => x.mode === 'ask' || !x.sum ? 'По договорённости' : (x.mode === 'from' ? 'от ' : '') + cash(x.sum, x.cur);
  /* контакты в описании: покупатель получит их, когда продавец примет заказ */
  const leak = s => /(?:t\.me|telegram\.me|wa\.me|instagram\.com|vk\.com)\/|(^|[\s(])@[a-z]\w{3,}|\+\d[\d\s()-]{7,}\d|\S+@\S+\.\S{2,}/i.test(String(s || ''));
  const code = id => 'РА-М-' + String(id).padStart(4, '0');
  const api = { CATS, byCat, CUR, MODES, fee, cents, num, cash, price, leak, code, PCT: 10, DAYS: 14, BMAX: 5, IMAX: 30, RULES: '2026-12-31' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RAMARKET = api;
})(typeof window !== 'undefined' ? window : globalThis);
