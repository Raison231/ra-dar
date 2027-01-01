// Список рецептов без зависимостей: его читают окно крафта, станки и карта. Договор: update-2027/kraft.md
// Последнее поле: t бывает из разных материалов; @станок:секунды делается и в станке, и руками
// [код, группа, 'чего×сколько …', что выходит, сколько, t: бывает из разных материалов]. Выход: m:слиток, b:блок, g:предмет
const R = `
ci М m:cu×2+m:ug×1 m:ci×2 @furnace:6
fi М m:fe×2+m:ug×1 m:fi×2 @furnace:6
gi М m:ag×2+m:ug×1 m:gi×2 @furnace:6
zi М m:au×2+m:ug×1 m:zi×2 @furnace:6
si М m:fi×2+m:ug×2 m:si×2 @furnace:9
ve М W×1 m:ve×2
me М m:fi×2+m:ci×1 m:me×2
ba М m:ci×1+m:sl×1 m:ba×2
po М m:ug×1+m:sl×1 m:po×4
gl М m:ze×4+m:sl×1+m:ug×1 b:gl×4 @furnace:8
li М b:gl×1+m:ci×1 m:li×2
kr М m:am×2+m:di×1 m:kr×2
pl М b:lo×1 b:pl×4
lo М g:brevno×1 b:lo×2
br М m:ze×4+m:ug×1 b:br×4 @furnace:8
ma М b:cb×2+m:sl×1 b:ma×2
lm М b:gl×1+m:ba×1 b:lm×4
kirka И W×2+S×3 g:kirka t
lopata И W×2+S×1 g:lopata t
topor И W×2+S×2 g:topor t
molot И W×2+m:fi×3 g:molot
benzopila И W×1+m:me×2+m:si×1+m:ba×1 g:benzopila
otboy И m:me×2+m:si×2+m:ba×2 g:otboy
prohod И m:me×4+m:si×4+m:di×2 g:prohod
udochka И W×2+m:ve×1+m:ci×1 g:udochka
kryuk И m:fi×2+m:ve×3+m:me×1 g:kryuk
truba2 И m:ci×2+m:li×2 g:truba2
leyka И m:ci×2 g:leyka
ognetush И m:fi×2+m:sl×2 g:ognetush
ventil И m:me×1+m:ba×1 g:ventil
mech О W×3 g:mech t
shchit О W×3+m:fi×2 g:shchit
kopyo О W×2+S×1+m:ve×1 g:kopyo t
luk О W×3+m:ve×2 g:luk
strela О W×1+S×1 g:strela×8
arbalet О W×2+m:ve×1+m:me×1 g:arbalet
rogatka О W×1+m:ve×1 g:rogatka
bumerang О W×2 g:bumerang
pushka О m:si×3+m:po×2+W×1 g:pushka
yadro О m:fi×1 g:yadro×8
katapulta О W×6+m:ve×3+m:me×1 g:katapulta
dinamit О m:po×3+m:ve×1 g:dinamit×2
svetmech О m:kr×1+m:ba×1+m:si×1 g:svetmech
zazhig О m:fi×1+m:ug×3 g:zazhig
snezhok О b:sn×1 g:snezhok×8
ranets С m:si×2+m:me×2+m:ba×1+m:po×2 g:ranets
metla С W×2+m:ve×1+m:kr×1 g:metla
palochka С W×1+m:zi×1+m:kr×2 g:palochka
batut С m:si×2+m:ve×4 g:batut
fakel С W×1+m:ug×1 g:fakel×4
fonarik С m:fi×1+m:ba×1+m:li×1 g:fonarik
kaskasvet С m:fi×2+m:ba×1+m:li×1 g:kaskasvet
lampada С b:gl×1+m:fi×1+m:ug×1 g:lampada
nochnoy С m:am×1+m:gm×1 g:nochnoy×2
korona С m:zi×3+m:di×1 g:korona
salut С W×1+m:po×2 g:salut
gitara С W×3+m:ve×2+m:ci×1 g:gitara
baraban С W×2+m:ve×2 g:baraban
kolokol С m:ci×3+W×1 g:kolokol
kolonka С W×2+m:me×1+m:ba×2 g:kolonka
podkova С m:fi×1 g:podkova×2
tablichka С W×2 g:tablichka
flag С W×1+m:ve×2 g:flag`;
export const cut = s => { const [id, q] = s.split('×'); return { id, q: +q || 1 }; };
// Строка → { id, g, need: [{ id, q }], out: { id, q }, t?, at?, sec?, hand? }
export const read = l => { const [id, g, a, o, ...x] = l.trim().split(' '), w = x.find(q => q[0] === '@'), r = { id, g, need: a.split('+').map(cut), out: cut(o) }; if (x.includes('t')) r.t = 1; if (w) { const [at, sec] = w.slice(1).split(':'); Object.assign(r, { at, sec: +sec, hand: x.includes('only') ? 0 : 1 }); } return r; };
export const LIST = R.trim().split('\n').map(read);
