// Память движка в браузере: что выучено. Примеры лежат в самих проектах (P.learn), здесь только принятые правила
const KEY = 'domokroy.learn'; const blank = () => ({ v: 1, on: 1, active: {}, off: {}, tried: {}, words: [], log: [] });
export const K = (() => { try { const k = JSON.parse(localStorage.getItem(KEY)); return k?.v === 1 ? { ...blank(), ...k } : blank(); } catch { return blank(); } })();
export const keep = () => { K.log = K.log.slice(0, 60); const t = Object.keys(K.tried); if (t.length > 200) for (const k of t.slice(0, t.length - 200)) delete K.tried[k]; try { localStorage.setItem(KEY, JSON.stringify(K)); } catch { /* места нет: знания живут до перезагрузки */ } };
