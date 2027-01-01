// Готовые «вайбы»: стиль, свет и то, чем занимаются комнаты. Подходят к любому дому: лишние комнаты получают сценарий из списка.
export const SETS = [
  { id: 'sea', n: 'Дом у моря', d: 'Терракота, лён, ужин на террасе', style: 'sea', hour: 18, out: ['odine', 'terrace'], extra: ['yoga', 'art'] },
  { id: 'friends', n: 'Дом для друзей', d: 'Бар, бильярд, костёр и кино', style: 'mid', hour: 20.5, out: ['terrace', 'odine'], extra: ['bar', 'game', 'cinema'], solo: 'studio' },
  { id: 'neon', n: 'Студия стримера', d: 'Неон, звук, свет для эфира', style: 'neon', hour: 21.5, extra: ['stream', 'cinema', 'game'] },
  { id: 'retreat', n: 'Ретрит', d: 'Тишина, йога, купель во дворе', style: 'japandi', hour: 8.5, out: ['terrace'], extra: ['yoga', 'library', 'art'] },
  { id: 'kids', n: 'Семья с детьми', d: 'Домики-кровати, мастерская, кухня', style: 'scandi', hour: 11, out: ['odine', 'terrace'], extra: ['kids', 'kids', 'art', 'game'] },
  { id: 'wine', n: 'Дом винодела', d: 'Орех, ковры, погреб и камин', style: 'georgia', hour: 19, out: ['odine', 'terrace'], extra: ['wine', 'library', 'dine'] },
  { id: 'chalet', n: 'Шале в горах', d: 'Огонь, шкуры, сауна после лыж', style: 'chalet', hour: 17.5, out: ['terrace'], extra: ['sauna', 'library', 'game'] },
  { id: 'artist', n: 'Мастерская художника', d: 'Мольберты, зелень, цвет', style: 'boho', hour: 12.5, extra: ['art', 'music', 'library'] },
  { id: 'forest', n: 'Лесной дом', d: 'Живая стена, дерево, мох', style: 'eco', hour: 9.5, out: ['terrace'], extra: ['yoga', 'work', 'library'] },
  { id: 'cinema', n: 'Чёрный бархат', d: 'Мрамор, латунь, домашнее кино', style: 'lux', hour: 20, out: ['terrace', 'opool'], extra: ['cinema', 'bar', 'work'] },
  { id: 'loft', n: 'Лофт музыканта', d: 'Кирпич, кожа, пианино и винил', style: 'loft', hour: 18.5, extra: ['music', 'bar', 'stream'] },
  { id: 'soft', n: 'Мягкий дом', d: 'Ни одного острого угла', style: 'minimal', hour: 10, out: ['terrace'], extra: ['yoga', 'work'] },
];
// Что в какой комнате: главная и мокрые остаются, лишние получают занятия из набора
export function usesOf(S, set) { const u = {}; let e = 0, o = 0, sleeps = 0; for (const LV of S.levels) for (const r of LV.list) { if (r.out) { if (set.out && r.area > 7) u[r.key] = set.out[o++ % set.out.length]; continue; } if (['game', 'library', 'cinema', 'work', 'gym'].includes(r.u) && e < set.extra.length) u[r.key] = set.extra[e++]; else if (r.u === 'sleep' && ++sleeps > 2 && e < set.extra.length) u[r.key] = set.extra[e++]; } return u; }
