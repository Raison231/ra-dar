// Виды дорог и покрытий. Без three.js. Метры. Договор: update-2027/dorogi.md
// sf: покрытие; line: разметка; walk: тротуар; curb: цветной бордюр трассы; st: рисунок разметки (0 нет, 1 прерывистая, 2 двойная и полосы, 3 трасса)
export const KINDS = {
  road: { n: 'Дорога', w: 6, surf: 'asphalt', sf: 'asphalt', line: 1, st: 1 },
  street: { n: 'Улица с тротуаром', w: 7, surf: 'asphalt', sf: 'asphalt', line: 1, walk: 1.8, st: 1 },
  avenue: { n: 'Проспект', w: 13, surf: 'asphalt', sf: 'asphalt', line: 1, walk: 2.6, st: 2 },
  dirt: { n: 'Грунтовка', w: 4, surf: 'dirt', sf: 'dirt', st: 0 },
  gravelr: { n: 'Гравийная', w: 4.5, surf: 'gravel', sf: 'gravel', st: 0 },
  cobble: { n: 'Брусчатка', w: 5, surf: 'concrete', sf: 'cobble', walk: 1.2, st: 0 },
  conc: { n: 'Бетонка, заезд', w: 4, surf: 'concrete', sf: 'concrete', st: 0 },
  track: { n: 'Гоночная трасса', w: 9, surf: 'asphalt', sf: 'asphalt', curb: 1, st: 3 }
};
// Покрытия площадок. hard: твёрдое, ложится поверх рыхлого
export const SF = {
  asphalt: { n: 'Асфальт', hard: 1, surf: 'asphalt' }, concrete: { n: 'Бетон', hard: 1, surf: 'concrete' }, paver: { n: 'Плитка', hard: 1, surf: 'concrete' }, cobble: { n: 'Брусчатка', hard: 1, surf: 'concrete' },
  gravel: { n: 'Гравий', hard: 0, surf: 'gravel', v: .5 }, dirt: { n: 'Грунт', hard: 0, surf: 'dirt', v: 0 }, sand: { n: 'Песок', hard: 0, surf: 'sand', v: 1 }
};
