// Меню паузы внутри игры: кнопка выхода открывает его вместо мгновенного выхода
import { openPause, closePause } from './index.js';
export function world(W) {
  W.pause = () => openPause(W);
  // В одиночном мире место игрока никто не отправляет, а продолжить надо там же
  const off = W.net.world.local ? W.on('tick', () => { const m = W.me; W.net.move({ p: m.p, r: m.r, h: m.h || 0, m: W.mode, w: m.who || null }); }) : null;
  return { off() { off?.(); closePause(); delete W.pause; } };
}
