// Голосовой ввод в текстовое поле. Сначала диктовка Claude, затем распознавание браузера, иначе подсказка про системную диктовку.
let dict = null; try { window.claude?.use?.('dictation').then(d => dict = d).catch(() => {}); } catch { /* вне Claude */ }
const HELP = /Mac/.test(navigator.platform) ? 'Нажмите в поле и включите диктовку Mac: клавиша с микрофоном или дважды Control.' : /iPhone|iPad|Android/.test(navigator.userAgent) ? 'Нажмите в поле и говорите через микрофон на клавиатуре телефона.' : 'Нажмите в поле и включите диктовку Windows: Win + H.';
let cur = null; // одновременно слушает только одно поле
export function voice(btn, field, say = () => {}) {
  let on = false, base = '', done = '', off = [], r = null; const put = t => { field.value = (base + (base && t ? ' ' : '') + t).trim(); field.dispatchEvent(new Event('input', { bubbles: true })); }, end = () => { if (!on) return; on = false; if (cur === stop) cur = null; btn.setAttribute('aria-pressed', 'false'); off.forEach(f => { try { typeof f === 'function' ? f() : f?.(); } catch { /* уже снято */ } }); off = []; };
  const stop = async () => { if (!on) return; try { if (r) r.stop(); else await dict?.stop(); } catch { /* уже остановлено */ } setTimeout(end, r ? 300 : 0); };
  btn.setAttribute('aria-pressed', 'false'); btn.onclick = () => {
    if (on) { stop(); return; } cur?.(); base = field.value.trim(); done = ''; r = null; const go = () => { on = true; cur = stop; btn.setAttribute('aria-pressed', 'true'); say('Слушаю. Нажмите ещё раз, чтобы закончить.'); };
    if (dict) { const p = dict.start(); off = [dict.onPartial(({ text }) => on && put((done + ' ' + text).trim())), dict.onFinal(({ text }) => { if (on) { done = (done + ' ' + text).trim(); put(done); } }), dict.onState(({ state }) => { if (state === 'idle' && on) end(); })]; go(); Promise.resolve(p).catch(e => { end(); field.focus(); say(e?.code === 'not_granted' ? 'Микрофон не разрешён, можно напечатать. ' + HELP : 'Диктовка не запустилась, нажмите ещё раз. ' + HELP); }); return; }
    const C = window.SpeechRecognition || window.webkitSpeechRecognition; if (!C) { field.focus(); return say(HELP); } r = new C(); r.lang = 'ru-RU'; r.continuous = true; r.interimResults = true;
    r.onresult = e => { let live = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) done += t; else live += t; } put(done + live); }; r.onerror = e => { if (e.error === 'no-speech') return; end(); field.focus(); say('Микрофон недоступен. ' + HELP); }; r.onend = end; try { r.start(); go(); } catch { field.focus(); say(HELP); } };
  return stop;
}
export const MIC = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2.500a2.300 2.300 0 0 1 2.300 2.300v4a2.300 2.300 0 0 1-4.600 0v-4A2.300 2.300 0 0 1 9 2.500zM4.300 8.500a4.700 4.700 0 0 0 9.400 0M9 13.200V16" fill="none" stroke="currentColor" stroke-width="1.500"/></svg>';
