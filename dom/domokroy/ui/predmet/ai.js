// Запросы к нейросети: предмет по фото или словам, правка, сцена.
import * as C from './core.js';
import { SPEC, ASK, FIX, TEXT, SET, SCENE } from './prompt.js';
const opt = images => ({ modelTier: 'complex', cache: false, ...(images?.length ? { images } : {}) });
export const why = e => e?.code === 'rate_limited' ? 'лимит запросов, подождите минуту и повторите' : e?.code === 'not_granted' ? 'доступ к нейросети не разрешён' : (e?.message || e?.code || 'неизвестная ошибка');
export async function shrink(f, max = 1500, q = .88) { const b = await createImageBitmap(f), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', q)); }
export const toUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
export const toBlob = u => { const [h, d] = u.split(','), s = atob(d), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: h.match(/:(.*?);/)[1] }); };
async function pics(sample, l) { const m = await sample.limits?.(); if (m && !m.images) throw Error('картинки сейчас недоступны, опишите предмет словами'); return l; }
// Ответ может прийти не того вида: пропускаем только то, что движок действительно собирает
export function check(s) { if (!s || !Array.isArray(s.parts)) throw Error('нейросеть вернула не проект, попробуйте ещё раз'); const b = C.build({ ...s, parts: s.parts.filter(q => !(q.type === 'mesh' && /^@/.test(q.data))) }); if (!b.stats.n && !s.parts.some(q => q.type === 'mesh')) throw Error(b.warn[0] || 'в проекте нет деталей'); return s; }
const noMesh = s => ({ ...s, parts: s.parts.filter(q => q.type !== 'mesh') });
const tail = (s, b) => '\nТекущий проект: ' + JSON.stringify(s) + '\nЗамечания движка: ' + (b.warn.join('; ') || 'нет');
export async function create(sample, { photo, words }) { const w = words ? '\nПожелания человека: ' + words : '', im = photo ? await pics(sample, [photo]) : null; return sample.json((photo ? ASK : TEXT) + SET + SPEC + w, opt(im)); }
export async function compare(sample, { photo, shot, spec, words }) { return check(await sample.json(FIX + SPEC + (words ? '\nПожелания человека: ' + words : '') + tail(spec, C.build(noMesh(spec))), opt(await pics(sample, [photo, shot])))); }
export async function edit(sample, { spec, words, photo, shot }) { return check(await sample.json((photo ? FIX : '') + SPEC + tail(spec, C.build(noMesh(spec))) + (words ? '\nЧто изменить' + (photo ? ' (важнее фото)' : '') + ': ' + words : ''), opt(photo ? await pics(sample, [photo, shot]) : null))); }
export async function scene(sample, { items, words }) { const r = await sample.json(SCENE + SPEC + '\nСцена: ' + JSON.stringify(items) + '\nПросьба: ' + words, opt()); if (!Array.isArray(r?.items)) throw Error('ответ не разобран, попробуйте сказать иначе'); return r; }
