// Список рецептов без зависимостей: его читают окно крафта, станки и карта. Договор: update-2027/kraft.md
// Последнее поле: t бывает из разных материалов; @станок:секунды делается и в станке, и руками
// x: неожиданное, в книге закрыто, пока не угадали. Выход c.код: новая вещь из things.js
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
fakel Ф W×1+m:ug×1 g:fakel×4
fonarik Ф m:fi×1+m:ba×1+m:li×1 g:fonarik
kaskasvet Ф m:fi×2+m:ba×1+m:li×1 g:kaskasvet
lampada Ф b:gl×1+m:fi×1+m:ug×1 g:lampada
nochnoy Ф m:am×1+m:gm×1 g:nochnoy×2
korona С m:zi×3+m:di×1 g:korona
salut С W×1+m:po×2 g:salut
gitara С W×3+m:ve×2+m:ci×1 g:gitara
baraban С W×2+m:ve×2 g:baraban
kolokol С m:ci×3+W×1 g:kolokol
kolonka С W×2+m:me×1+m:ba×2 g:kolonka
podkova С m:fi×1 g:podkova×2
tablichka С W×2 g:tablichka
flag С W×1+m:ve×2 g:flag
blaster О m:fi×2+m:me×1 g:blaster
vodyanoy О m:ci×2+b:gl×1 g:vodyanoy
snezhkomet О m:fi×2+m:me×1+b:sn×1 g:snezhkomet
trubka О W×1+m:ci×1 g:trubka
prashcha О m:ve×2 g:prashcha
drotik О W×1+m:ci×1 g:drotik×8
bita О W×4 g:bita
kinzhal О W×1+m:fi×1 c.kinzhal
katana О m:si×3+m:ve×1 c.katana
sekira О W×2+m:si×3 c.sekira
bulava О W×1+m:fi×3 c.bulava
cep О W×1+m:fi×2+m:ve×1 c.cep
perchat О m:me×1+m:si×1+m:ve×2 c.perchat
trezub О m:zi×2+m:ci×2 c.trezub
surik О m:fi×1+m:si×1 c.surik×8
toporik О W×1+m:fi×1 c.toporik×4
strogon О g:strela×8+m:ug×1 c.strogon×8
strled О g:strela×8+m:sl×1 c.strled×8
strtok О g:strela×8+m:ba×1 c.strtok×8
strboom О g:strela×8+m:po×2 c.strboom×8
butylka О b:gl×1 g:butylka×2
kogon О g:butylka×2+m:po×1 c.kogon×2
kled О g:butylka×2+b:sn×1 c.kled×2
ktok О g:butylka×2+m:ba×1 c.ktok×2
kvoda О g:butylka×2+m:sl×1 c.kvoda×2
kkras О g:butylka×2+m:am×1 c.kkras×2
posogon О W×3+m:kr×1+m:ug×4 c.posogon
posled О W×3+m:kr×1+m:sl×4 c.posled
postok О W×3+m:kr×1+m:ba×4 c.postok
garpun О m:si×2+m:me×1+g:kopyo×1 c.garpun
vihr О m:ci×3+m:me×2+m:ba×1 c.vihr
mishen О W×4+m:ve×1 g:mishen
faks Ф g:fakel×4+m:sl×1 c.faks×4
fakz Ф g:fakel×4+m:cu×1 c.fakz×4
fakf Ф g:fakel×4+m:am×1 c.fakf×4
fakb Ф g:fakel×4+m:gm×1 c.fakb×4
fakr Ф g:fakel×1+m:kr×1 c.fakr
koster Ф W×3+S×4+m:ug×1 c.koster
zharov Ф m:fi×2+m:ug×3 c.zharov
nfonar Ф m:fi×1+b:gl×1+m:ba×1 c.nfonar×2
lyustra Ф m:zi×2+m:ve×1+m:ba×1 c.lyustra
girl Ф m:ve×2+b:lm×1 c.girl×2
neon Ф m:gm×1+b:gl×1 c.neon×4
banksv Ф g:butylka×1+m:gm×1 c.banksv
svetilnik Ф S×1+m:am×3 c.svetilnik
lavala Ф m:ob×1+b:gl×1+m:ba×1 c.lavala
prozh Ф m:fi×3+m:li×2+m:ba×2 c.prozh
svecha Ф m:ve×1+m:sl×1 g:svecha×4
ledorub И W×1+m:si×1 c.ledorub
nozhovka И W×1+m:si×2 c.nozhovka
burav И W×2+m:fi×2+m:me×1 c.burav
serp И W×1+m:ci×2 c.serp
kosa И W×3+m:fi×2 c.kosa
kuvalda И W×2+m:si×4 c.kuvalda
magnit И m:fi×3+m:ba×1 c.magnit
gravi И m:si×2+m:kr×1+m:ba×2 c.gravi
pautin И m:me×1+m:ve×6+m:si×1 c.pautin
skovoroda И m:fi×2+W×1 g:skovoroda
prugin С m:si×2+m:me×1 c.prugin
propel С m:me×2+m:ba×2+m:ci×2 c.propel
delta С W×3+m:ve×5 c.delta
zont С W×1+m:ve×3 g:zont
fleita С W×1+m:am×1 c.fleita
buben С W×2+m:ci×1+m:ve×1 c.buben
rozhok С m:fo×1+m:ci×1 c.rozhok
truba С m:ci×4 g:truba
rupor С m:ci×2+m:ba×1 g:rupor
chasy С W×1+b:gl×1+m:ze×2 c.chasy
puzyri С b:gl×1+m:me×1 g:puzyri
pechyab С g:yabloko×2+m:ug×1 c.pechyab×2
salat С g:yabloko×1+g:banan×1+g:arbuz×1 c.salat×3
x_arbfon Н g:arbuz×1+g:fakel×1 c.x_arbfon x
x_arbomb Н g:arbuz×1+m:po×2 c.x_arbomb x
x_banmer Н g:banan×1+g:bumerang×1 c.x_banmer x
x_hach Н g:hachapuri×1+m:kr×1 c.x_hach x
x_rokt Н g:gitara×1+g:topor×1 c.x_rokt x
x_dyra Н m:ob×3+m:di×1 c.x_dyra x
x_drakon Н m:fo×2+m:kr×1 c.x_drakon x
x_zvezda Н m:gm×1+m:kr×1 c.x_zvezda x
x_kofe Н g:kofe2×1+m:ba×1 c.x_kofe x
x_tort Н g:tort×1+m:po×1 c.x_tort x
x_morozh Н g:morozhenoe×1+m:sl×1 c.x_morozh x
x_mishka Н g:kukla×1+g:kolonka×1 c.x_mishka x
x_skovo Н g:skovoroda×1+m:ba×1 c.x_skovo x
x_korona Н g:korona×1+m:ba×2 c.x_korona x
x_glaz Н g:truba2×1+m:em×1 c.x_glaz x
x_podk Н g:podkova×1+m:em×1 c.x_podk x
x_snezh Н g:snezhok×1+m:ob×1 c.x_snezh×4 x
x_raketa Н g:sharik×1+m:po×1 c.x_raketa x
x_kniga Н S×2+m:kr×1+m:em×1 c.x_kniga x`;
export const cut = s => { const [id, q] = s.split('×'); return { id, q: +q || 1 }; };
// Строка → { id, g, need: [{ id, q }], out: { id, q }, t?, at?, sec?, hand? }
export const read = l => { const [id, g, a, o, ...x] = l.trim().split(' '), w = x.find(q => q[0] === '@'), r = { id, g, need: a.split('+').map(cut), out: cut(o) }; if (x.includes('t')) r.t = 1; if (x.includes('x')) r.x = 1; if (w) { const [at, sec] = w.slice(1).split(':'); Object.assign(r, { at, sec: +sec, hand: x.includes('only') ? 0 : 1 }); } return r; };
export const LIST = R.trim().split('\n').map(read);
