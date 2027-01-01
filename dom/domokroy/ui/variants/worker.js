// Экзамен уроков в фоне, чтобы экран не замирал. После работы закрывается и отдаёт память
import * as L from '../../engine/learn/learn.js';
self.onmessage = async e => { const { key, r, now, words } = e.data; let OUT = null; try { OUT = await import('../../engine/outbuild/catalog.js'); } catch { /* без каталога */ } try { L.learnWords(words); postMessage({ res: await L.lesson(key, r, now, { OUT }) }); } catch (x) { postMessage({ err: String(x?.message || x) }); } };
postMessage({ up: 1 });
