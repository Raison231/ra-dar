// Готовые вещи и образы. Вещь: 'название=крой цвет,цвет,цвет узор фактура рисунок длина'. Образ: название, слова, вещи, внешность
import { cutOf, make, code, normFit, CUTS, PATS, MARKS, canMark, canLen } from './cuts.js';
const one = s => { const [k, c = '', ...r] = s.trim().split(' '), o = { c: c === '_' ? [] : c.split(',').filter(Boolean) }; for (const q of r) if (/^p:/.test(q)) o.p = q.slice(2); else if (/^f\d/.test(q)) o.f = +q[1]; else if (/^l-?\d/.test(q)) o.l = +q.slice(1); else if (/^m:/.test(q)) o.e = 'm' + q.slice(2); else if (/^t:/.test(q)) o.e = 't' + q.slice(2).replace(/_/g, ' '); return make(k, o); };
const T = `Футболка «Батуми»=tee f6f4ee,2f6fc1 t:БАТУМИ
Чёрная футболка с черепом=tee 202426,f6f4ee m:skull
Футболка с котом=tee f2b92d,202426 m:cat
Тай-дай=tee ea7fa3,35b3ab p:td
Футболка в полоску=tee f6f4ee,d8402c p:st
Космическая футболка=tee 7d5bb5,35b3ab p:ga
Майка «Море»=tank f6f4ee,2f6fc1 m:wave
Леопардовая майка=tank e0a85a,202426 p:le
Тельняшка=long f6f4ee,2f4f8f p:st
Лонгслив с ракетой=long 39506b,f2b92d m:rocket
Клетчатая рубашка=shirt d8402c,202426,f6f4ee p:pl
Рубашка в клетку лесоруба=shirt 1f6a4a,202426,f6f4ee p:pl
Белая рубашка=shirt f6f4ee
Джинсовая рубашка=shirt 5f86b0,5f86b0,e0ac38 p:de
Гавайка «Пальмы»=hawaii 35b3ab,f6f4ee p:fl
Гавайка «Закат»=hawaii e8772e,f2d15a p:fl
Поло зелёное=polo 1f8a64,f6f4ee
Блузка шёлковая=blouse f4c6d2,f6f4ee f4
Свитер с оленьим узором=sweater 9b1f2e,f6f4ee p:sn
Свитер бежевый=sweater d9c7a5,7b4b2a
Радужный свитер=sweater f6f4ee,ea7fa3 p:ra
Худи «Мечтай»=hoodie ea7fa3,f6f4ee t:Мечтай
Худи с мишкой=hoodie 8a5a3a,f4dcc0 m:bear
Худи «Строитель»=hoodie f2b92d,202426 m:house
Худи «Галактика»=hoodie 7d5bb5,ea7fa3 p:ga
Худи с пламенем=hoodie 202426,f6f4ee p:fi
Форма футболиста=jersey d8402c,f6f4ee t:10
Форма баскетболиста=jersey 7d5bb5,f2b92d t:23
Красное платье=dress d8402c,f6f4ee
Платье в горошек=dress 202426,f6f4ee p:do
Платье с цветами=dress 9fdcc0,ea7fa3 p:fl
Бальное платье=gown 7d5bb5,f6f4ee f4
Свадебное платье=gown fbfaf5,f4e0e6 f4
Платье «Северное сияние»=gown 1f8a64,7d5bb5 p:gr f4
Сарафан подсолнух=sara f2b92d,f6f4ee p:fl
Рабочий комбинезон=overall 2f5d8f,f2b92d
Гоночный комбинезон=overall d8402c,f6f4ee p:ch
Джинсовый комбинезон=dung 4f74a0,f6f4ee,e0ac38
Скафандр=suit f1f1ec,d8402c,7cc3ea
Марсианский скафандр=suit e8772e,202426,35e0d4
Костюм героя=hero2 2f4fb0,d8402c,f2b92d m:bolt
Тёмный герой=hero2 2b2f36,1a1c20,f2b92d m:moon
Костюм скелета=skel 1d1f21,f6f4ee
Кигуруми медведь=kigu 8a5a3a,f4dcc0
Кигуруми панда=kigu 2b2d30,f6f4ee
Кигуруми дракон=kigu 4f9a4a,f2d15a p:sc
Кигуруми единорог=kigu f4e7f4,ea7fa3
Кимоно=kimono f6f4ee,202426
Кимоно с журавлями=kimono 2f4f8f,f4c6d2 p:fl
Бомбер=jacket 3b5b4a,202426,cfd6da
Бомбер с драконом=jacket 202426,d8402c,f2b92d m:dino
Джинсовка=jacket 5f86b0,5f86b0,cfd6da p:de
Неоновая ветровка=jacket 35e0d4,202426,ea7fa3 f3
Косуха=moto2 1e2022,cfd6da,cfd6da
Косуха с черепом=moto2 1e2022,cfd6da,f6f4ee m:skull
Красная кожаная куртка=moto2 9b1f2e,cfd6da,f2b92d m:flame
Оранжевый пуховик=puffer e8772e,202426
Серебряный пуховик=puffer cfd6da,2f6fc1 f2
Пальто=coat b08a5a,4d2e1e
Клетчатое пальто=coat 8d9498,4a4f55 p:pl
Шуба=fur d9c9b0,f3ece0
Розовая шуба=fur ea7fa3,f6d5df
Жёлтый дождевик=rain f2c32d,f6f4ee
Пиджак=blazer 2b3038,202426,e0ac38
Бархатный пиджак=blazer 7c2230,202426,e0ac38 f4
Золотой пиджак=blazer e0ac38,202426,202426 f2
Жилет рыбака=vest 6b6f45,4a4630
Жилет строителя=vest e8772e,f2f27a
Белый халат=lab f6f8f8
Чоха=chokha 1f2226,cfd6da,7c2230
Белая чоха=chokha f1ede2,cfd6da,202426
Рыцарские доспехи=armor b9c0c4,e0ac38 m:crown
Золотые доспехи=armor e0ac38,7c2230 m:sun
Чёрные доспехи=armor 3a3d42,d8402c m:skull
Мантия волшебника=mantle 3b3b8f,e0ac38 p:sr
Мантия ведьмы=mantle 2b2340,7d5bb5
Пончо=poncho d8402c,f2b92d,1f8a64
Джинсы=jeans 39506b,c79a4a
Чёрные джинсы=jeans 2b2e33,cfd6da
Светлые джинсы=jeans 8fb0cf,c79a4a
Брюки=pants 30343c
Широкие штаны=wide 6b6f45
Расклешённые цветочные=wide e8772e,f2d15a p:fl
Леггинсы космос=slim 2f4f8f,ea7fa3 p:ga
Спортивные штаны=jogg 202426,f6f4ee
Карго=cargo 7a7450,4a4630
Камуфляжные карго=cargo 6b6f45,3b3f2a p:ca
Шорты=shorts c9a25c
Пляжные шорты=shorts 35b3ab,f6f4ee p:fl
Юбка=skirt 7c2230
Джинсовая юбка=skirt 5f86b0,5f86b0 p:de
Юбка в складку=pleat 2f3a55,d8402c p:pl
Килт=kilt 8a2a24,1f4a3a p:pl
Длинная юбка=maxi 1f8a64,f6f4ee p:fl
Латные штаны=greave b9c0c4,4a4f55
Белые кроссовки=sneak f2efe8,d8402c,f6f4ee
Неоновые кроссовки=sneak b6e04a,202426,f6f4ee f3
Красные кеды=high d8402c,f6f4ee,f6f4ee
Чёрные кеды=high 202426,f6f4ee,f6f4ee
Ботинки=boots 8a5a2c,3b2416
Ковбойские сапоги=cowb 9a5a2a,3b2416
Чёрные сапоги=cowb 202426,202426
Резиновые сапоги=rub f2c32d,f6f4ee
Туфли=shoe 202426,202426
Красные каблуки=heel d8402c
Сандалии=sand 8a5a2c
Ролики=roll f6f4ee,35b3ab,e8772e
Тапочки-зайцы=bun f4c6d2,f6f4ee
Ласты=flip 2f6fc1,f2b92d
Латные сапоги=sabat b9c0c4,e0ac38
Плащ героя=cape d8402c,f2b92d f4 m:bolt
Чёрный плащ=cape 202426,7c2230 f4
Плащ звёздной ночи=cape 2f2f7a,f2d15a p:ga
Королевская мантия=royal 9b1f2e,f6f4ee
Рюкзак=pack 2f6fc1,202426,f2b92d
Походный рюкзак=pack 6b6f45,4a3626,e0ac38 m:mount
Крылья ангела=wing fbfaf5
Крылья бабочки=bfly e8772e,202426,f2b92d
Крылья феи=bfly 9fdcc0,7d5bb5,f6f4ee f3
Крылья дракона=drag 7c2230,2b1a1a
Лисий хвост=tail e0762c,f6f4ee
Гитара за спиной=guitar c26a2a,3b2416
Меч за спиной=sword cfd6da,7c2230
Красная кепка=cap d8402c,202426
Кепка «Домокрой»=cap 1f5a46,d8402c m:house
Кепка назад=capb 2f6fc1,f6f4ee
Шапка=beanie 39506b
Шапка с помпоном=pom d8402c,f6f4ee
Ковбойская шляпа=cowboy 9a6a3a,4d2e1e
Шляпа=fedora 4a4f55,202426
Соломенная шляпа=straw e3c684,d8402c
Цилиндр=tophat 202426,7c2230
Панама=bucket d9c7a5
Каска строителя=hard f2b92d,f6f4ee
Мотошлем=moto d8402c,f6f4ee,1a2430
Мотошлем с пламенем=moto 202426,e8772e,1a2430 p:fi
Рыцарский шлем=knight b9c0c4,d8402c
Шлем викинга=viking 8a9398,efe6cf,e0ac38
Корона=crown e0ac38,d8402c
Ледяная корона=crown bfe6f4,2f6fc1 f3
Диадема=tiara dfe6ea,7cc3ea
Колпак волшебника=wizard 3b3b8f,e0ac38 p:sr
Ведьминская шляпа=wizard 202426,7d5bb5
Шапка Деда Мороза=santa d8402c,f6f4ee
Ушанка=ushanka 5b4636,b79a78
Берет=beret d8402c
Поварской колпак=chef f6f4ee
Заячьи уши=bunny f6f4ee,ea9ab0
Кошачьи ушки=catear 202426,ea7fa3
Рожки=horns b3261a
Нимб=halo ffe9a8
Наушники=phones 202426,d8402c
Неоновые наушники=phones 35e0d4,ea7fa3 f3
Венок=wreath ea7fa3,f2b92d,4f9a4a
Шлем космонавта=space f6f4ee,e0a23a,d8402c
Пиратская треуголка=tri 202426,e0ac38
Папаха=papaha 2b2724
Белая папаха=papaha efe9dc
Сванская шапка=svan 8d9498,202426
Бандана=band d8402c,f6f4ee p:do
Голова-тыква=pump e8772e,2b1a10,4f9a4a
Очки=glass 202426
Тёмные очки=sun 202426,1a1c1e
Розовые очки сердечками=heart d8402c,ea7fa3
Горнолыжная маска=ski f6f4ee,e8772e,202426
Кибервизор=visor 35e0d4,202426
Маска ниндзя=ninja 202426
Маска героя=hero d8402c
Повязка пирата=patch 202426
Нос клоуна=nose e0332a
Усы=stache 3b2416
Шарф=scarf d8402c,f6f4ee
Полосатый шарф=scarf 7c2230,f2b92d p:st
Галстук=tie 2f4f8f
Бабочка=bow 202426
Золотая цепь=chain e0ac38
Бусы=beads f6f4ee
Шейный платок=kerch d8402c,f6f4ee p:do
Медаль=medal e0ac38,2f6fc1
Цветочная гирлянда=lei ea7fa3,f2b92d,f6f4ee
Перчатки=glove 202426
Варежки=mitt d8402c,f6f4ee p:sn
Боксёрские перчатки=box d8402c,f6f4ee
Латные перчатки=gaunt b9c0c4,e0ac38
Часы=watch 202426,e0ac38
Серебряные часы=watch cfd6da,202426
Золотой браслет=bang e0ac38
Серебряный браслет=bang cfd6da
Неоновый браслет=bang 35e0d4 f3
Радужный браслет=beadb d8402c,f2b92d,2f6fc1
Жемчужный браслет=beadb f6f4ee,f6f4ee,ea7fa3
Кожаный напульсник=cuff 5b3a22,e0ac38
Браслет рокера=spike 202426,cfd6da
Фитнес-браслет=smart 202426,35e0d4
Браслет мага=gemb cfd6da,7d5bb5`;
export const READY = T.split('\n').map(s => { const [n, v] = s.split('='), w = one(v); return { n, w, code: code(w), slot: cutOf(w.k).slot }; });
const F = [
  ['Хозяин участка', 'хозяин|фермер|дачник', 'shirt d8402c,202426,f6f4ee p:pl|jeans|cowb|straw', ''], ['Строитель', 'строител|прораб', 'tee f2b92d,202426|vest e8772e,f2f27a|cargo 2f4f8f,202426|boots|hard|glove e0ac38', ''], ['Пират', 'пират', 'long f6f4ee,202426 p:st|moto2 4d2e1e,e0ac38,e0ac38|pants 30343c|cowb|tri|patch', ''], ['Рыцарь', 'рыцар', 'sweater 4a4f55,4a4f55|armor m:crown|greave|sabat|gaunt|knight|cape d8402c,f2b92d', ''],
  ['Золотой паладин', 'паладин', 'sweater 7c2230,7c2230|armor e0ac38,7c2230 m:sun|greave e0ac38,7c2230|sabat e0ac38,7c2230|gaunt e0ac38,7c2230|cape fbfaf5,e0ac38 m:sun', ''], ['Король', 'корол(?!ев)|царь|царя|царем', 'shirt f6f4ee|blazer 7c2230,e0ac38,e0ac38 f4|pants 202426|cowb|crown|royal', ''], ['Королева', 'королев|принцесс', 'gown 7d5bb5,f6f4ee|heel cfd6da|tiara|beads', 'long'], ['Волшебник', 'волшебник|маг(?![а-я])|магом|чародей|колдун', 'long 3b3b8f|mantle 3b3b8f,e0ac38 p:sr|pants 202426|cowb 4d2e1e|wizard', ''],
  ['Ведьма', 'ведьм', 'dress 202426,7d5bb5|boots 202426|wizard 202426,7d5bb5|cape 2b2340,7d5bb5', 'long'], ['Космонавт', 'космонавт|астронавт', 'suit|boots cfd6da,8d9498|glove f6f4ee|space', ''], ['Марсианин', 'марсиан', 'suit e8772e,202426,35e0d4|boots 202426,202426|visor|glove 202426', '', '9fd08a'], ['Супергерой', 'супергеро|геро(?:й|ем|я)', 'hero2 m:bolt|cowb d8402c,d8402c f4|hero|cape d8402c,f2b92d m:bolt|glove d8402c f4', ''],
  ['Тёмный герой', 'темн\\S* геро|бэтмен|летуч', 'hero2 2b2f36,1a1c20,f2b92d m:moon|cowb 202426,202426|hero 202426|cape 202426,202426|glove 202426', ''], ['Ниндзя', 'ниндз', 'kimono 2b2e33,d8402c|shoe|ninja|sword|glove 202426', ''], ['Каратист', 'карат|дзюдо|борец|самбо', 'kimono|band d8402c,f6f4ee', ''], ['Самурай', 'самура', 'kimono 7c2230,202426|armor 3a3d42,d8402c|sabat 3a3d42,d8402c|sword', 'bun'],
  ['Ковбой', 'ковбо', 'shirt 5f86b0,5f86b0,e0ac38 p:de|vest 7b4b2a,4d2e1e f1|jeans|cowb 9a5a2a,3b2416|cowboy|kerch', ''], ['Байкер', 'байкер|мотоциклист|рокер', 'tee 202426,f6f4ee m:flame|moto2 m:skull|jeans 2b2e33|boots 202426,202426|moto 202426,e8772e,1a2430 p:fi|glove', ''], ['Гонщик', 'гонщик|автогон|пилот', 'overall d8402c,f6f4ee m:bolt|sneak f6f4ee,d8402c|moto d8402c,f6f4ee,1a2430|glove f6f4ee', ''], ['Викинг', 'викинг', 'long 6b665c|fur 5b4636,7b5a3a|pants 4d3b2c|cowb|viking|sword', 'brd', '', 1],
  ['Джигит', 'джигит|грузин|горец|кавказ', 'long 7c2230|chokha|pants 202426|cowb 202426,202426|papaha', ''], ['Светлая чоха', 'светл\\S* чох|жених', 'long 202426|chokha f1ede2,cfd6da,202426|pants 202426|cowb 202426,202426|papaha efe9dc', ''], ['Сван', 'сван', 'sweater d9c7a5,7b4b2a|vest 4d3b2c,202426 f5|pants 4a4f55|boots|svan|pack 6b6f45,4a3626,e0ac38 m:mount', ''], ['Моряк', 'моряк|капитан|матрос', 'long f6f4ee,2f4f8f p:st|blazer 2f3a55,e0ac38,e0ac38|pants f6f4ee|shoe|cap f6f4ee,202426 m:anchor', ''],
  ['На пляж', 'пляж|курорт|отпуск|серф', 'hawaii|shorts 2f6fc1,f6f4ee|sand|sun|lei|straw', ''], ['Ныряльщик', 'ныря|дайв|аквалан|водолаз', 'hero2 202426,2f6fc1,f2b92d m:wave|flip|ski 202426,7cc3ea,f2b92d', ''], ['Лыжник', 'лыжн|сноубор|горнолыж', 'sweater|puffer 2f6fc1,f2b92d|jogg 202426,f2b92d|boots cfd6da,202426 f6|pom|ski|glove', ''], ['Турист', 'турист|поход|путешествен', 'tee 4f9a4a,f6f4ee m:mount|jacket e8772e,202426|cargo|boots|bucket 6b6f45|pack 6b6f45,4a3626,e0ac38', ''],
  ['Рыбак', 'рыбак', 'long 6b665c|vest 6b6f45,4a4630|cargo 4a4630|rub 1f6a4a,202426|bucket 6b6f45', ''], ['Дождливый день', 'дожд', 'long 2f4f8f|rain|jeans|rub', ''], ['Деловой', 'делов|бизнес|офис|директор', 'shirt f6f4ee|blazer|pants 2b3038|shoe|tie 7c2230|watch', ''], ['Вечеринка', 'вечеринк|диско|клуб', 'shirt 202426,202426,e0ac38|blazer e0ac38,202426,202426 f2|pants 202426|shoe f6f4ee|sun|chain', ''],
  ['Ретро-диско', 'ретро|семидесят', 'hawaii e8772e,f2d15a|wide f6f4ee|shoe f6f4ee,202426|heart f2b92d,e8772e|chain', 'curl'], ['Хиппи', 'хиппи', 'tee ea7fa3,35b3ab p:td|wide 5f86b0,f2b92d p:fl|sand|wreath|beads f2b92d|glass e0ac38', 'long'], ['Рэпер', 'рэпер|хип-хоп|уличн', 'hoodie 202426,f2b92d m:crown|wide 4a4f55|sneak f6f4ee,f2b92d|capb 202426,f2b92d|chain|sun', ''], ['Скейтер', 'скейт', 'tee f6f4ee,202426 m:flame|cargo|high 202426,f6f4ee,f6f4ee|capb d8402c,202426|pack 202426,d8402c,f2b92d', ''],
  ['Роллерша', 'ролик|роллер', 'tank ea7fa3,f6f4ee m:bolt|shorts 35b3ab|roll|phones 35e0d4,ea7fa3 f3', 'tail'], ['Футболист', 'футболист', 'jersey|shorts f6f4ee|sneak 202426,f6f4ee', ''], ['Баскетболист', 'баскетбол', 'jersey 7d5bb5,f2b92d t:23|shorts 7d5bb5,f2b92d l2|high f2b92d,f6f4ee,f6f4ee|band f2b92d,7d5bb5', ''], ['Боксёр', 'боксер', 'tank 202426|shorts d8402c,f6f4ee f4 l1|high 202426,f6f4ee,202426|box', ''],
  ['Киберпанк', 'кибер|неонов\\S* образ|робот', 'tee 202426,35e0d4 m:eye|jacket 2b2e33,35e0d4,ea7fa3 m:eye|slim 202426|boots 202426,35e0d4|visor|phones 35e0d4,ea7fa3 f3', 'moh', '', '', 'ea7fa3'], ['Медведь', 'медвед', 'kigu|bun 8a5a3a,f4dcc0', ''], ['Панда', 'панд', 'kigu 2b2d30,f6f4ee|bun 2b2d30,f6f4ee', ''], ['Дракоша', 'дракош|динозавр|дракон', 'kigu 4f9a4a,f2d15a p:sc|drag 4f9a4a,1f5a2a|bun 4f9a4a,f2d15a', ''],
  ['Единорог', 'единорог', 'kigu f4e7f4,ea7fa3|bun ea7fa3,f6f4ee|bfly ea7fa3,7d5bb5,f6f4ee', ''], ['Зайчик', 'зайчик|зайк|кролик|заяц', 'sweater f6f4ee,ea9ab0|skirt ea9ab0|bun|bunny', ''], ['Лиса', 'лис(?:а|ой|ичк)', 'sweater e0762c,f6f4ee|pants 4d2e1e|boots 4d2e1e,202426|catear e0762c,f6f4ee|tail', ''], ['Ангел', 'ангел', 'gown fbfaf5,e0ac38|sand e0ac38|halo|wing', 'long'],
  ['Чертёнок', 'черт|дьявол|демон', 'tee 7c2230,202426 m:flame|slim 202426|boots 202426,7c2230|horns|drag', ''], ['Фея', 'фе(?:я|ей|и)(?![а-я])', 'dress 9fdcc0,ea7fa3 p:gr f4|shoe 9fdcc0|wreath|bfly 9fdcc0,7d5bb5,f6f4ee f3', 'long'], ['Скелет', 'скелет', 'skel|shoe|glove f6f4ee f0', ''], ['Тыквенный джек', 'тыкв|хэллоуин|хеллоуин', 'shirt 202426|blazer 202426,e8772e,e8772e|pants 202426|shoe|pump|bow e8772e', ''],
  ['Вампир', 'вампир|дракул', 'shirt f6f4ee|blazer 202426,7c2230,7c2230|pants 202426|shoe|cape 202426,9b1f2e|bow 9b1f2e', '', 'f3d3bd'], ['Дед Мороз', 'дед\\S* мороз|санта', 'long f6f4ee|fur d8402c,f6f4ee|pants 7c2230|cowb f6f4ee,d8402c f5|santa|mitt f6f4ee,f6f4ee', '', '', 1, 'f6f4ee'], ['Снегурочка', 'снегур', 'gown 7cc3ea,f6f4ee p:sn|fur 9fd3e8,f6f4ee|boots f6f4ee,f6f4ee f5|pom 7cc3ea,f6f4ee|mitt 7cc3ea,f6f4ee', 'brd', '', '', 'd9b26a'], ['Клоун', 'клоун', 'overall f2b92d,d8402c p:do|shoe d8402c,f6f4ee|nose|bow 35b3ab|tophat 7d5bb5,f2b92d', 'curl', 'f3d3bd', '', 'd8402c'],
  ['Повар', 'повар|шеф', 'shirt f6f4ee,f6f4ee,202426|pants 202426,f6f4ee p:ch|shoe|chef|kerch d8402c', ''], ['Учёный', 'учен|доктор|врач|профессор', 'shirt 9fd3e8|lab|pants 4a4f55|shoe 4d2e1e|glass|tie 7c2230', ''], ['Сумасшедший учёный', 'сумасшедш', 'shirt b6e04a,202426|lab|pants 202426|rub 202426,b6e04a|ski 202426,b6e04a,202426|glove b6e04a f6', 'moh', '', '', 'e8e6e1'], ['Художница', 'художни', 'long f6f4ee,202426 p:st|dung 4f74a0,f6f4ee,e0ac38 m:flower|high f2b92d,f6f4ee,f6f4ee|beret|kerch d8402c,d8402c', 'bob'],
  ['Музыкант', 'музыкант|гитарист|бард', 'tee 202426,d8402c m:note|moto2|jeans 2b2e33|boots 202426,202426|sun|guitar', ''], ['Фламенко', 'фламенк|цыган', 'gown d8402c,202426 p:do|heel 202426|wreath d8402c,d8402c,4f9a4a', 'bun'], ['Деревенская ярмарка', 'ярмарк|сельск', 'sara|sand|straw|lei f2b92d,f6f4ee,ea7fa3', 'brd'], ['Школьница', 'школ|студент', 'shirt f6f4ee|sweater 2f3a55,f2b92d|pleat|shoe|tie d8402c|pack', 'tail'],
  ['Осень в городе', 'осен|город', 'sweater|coat|jeans|boots|scarf 7c2230,f2b92d p:st|beret 7c2230', 'long'], ['Зима в Гудаури', 'зим|тепл', 'sweater 9b1f2e,f6f4ee p:sn|puffer|jogg|boots|pom|scarf f6f4ee,d8402c|mitt', ''], ['Домашний', 'домашн|пижам|уют', 'hoodie ea7fa3,f6f4ee m:moon|jogg 8d9498,f6f4ee|bun', ''], ['Звёздный странник', 'странник|звездн', 'long 202426|mantle 2f2f7a,f2d15a p:ga|slim 202426|cowb 202426,202426|visor 7d5bb5,202426|cape 2f2f7a,f2d15a p:ga', ''],
];
export const LOOKS = F.map(([n, w, L, t = '', s = '', d = '', h = '']) => { const f = { b: { s, h, t, d: d === '' ? '' : String(d) } }; for (const q of L.split('|')) { const v = one(q); f[cutOf(v.k).slot] = v; } return { n, re: new RegExp('(?:^| )(?:' + w + ')'), fit: normFit(f) }; });
// ---------- случайное: одно зерно всегда даёт одно и то же ----------
export const rng = s => { let a = 2166136261; for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const PAL = [['202426', 'd8402c', 'f2b92d'], ['2f4f8f', 'f6f4ee', 'e0ac38'], ['1f8a64', 'f2d15a', 'f6f4ee'], ['7d5bb5', 'ea7fa3', '35e0d4'], ['d9c7a5', '7b4b2a', '1f5a46'], ['f6f4ee', '202426', 'd8402c'], ['e8772e', '2f3a55', 'f6f4ee'], ['35b3ab', 'f6b48c', '202426'], ['7c2230', 'e0ac38', 'f6f4ee'], ['8d9498', 'b6e04a', '202426'], ['ea7fa3', '7cc3ea', 'f6f4ee'], ['4d2e1e', 'd9b26a', '9fdcc0']];
const pick = (r, L) => L[Math.floor(r() * L.length)];
export function randomThing(seed, slot) { const r = rng(seed), K = CUTS.filter(k => (!slot || k.slot === slot)), k = pick(r, K), c = pick(r, PAL), plain = k.slot === 'face' || ['crown', 'halo', 'wing', 'chain'].includes(k.id); return make(k.id, { c: r() < .25 && plain ? k.c : [c[0], c[1], c[2]], p: plain || r() < .45 ? k.p : pick(r, PATS).id, f: r() < .12 ? pick(r, [3, 2, 4]) : k.f, e: canMark(k) && r() < .4 ? 'm' + pick(r, MARKS).id : '', l: canLen(k) ? Math.floor(r() * 5) - 2 : 0 }); }
export function randomLook(seed, who) { const r = rng(seed), c = pick(r, PAL), f = {}, put = (slot, pr, ids) => { if (r() > pr) return; const K = CUTS.filter(k => k.slot === slot && (!ids || ids.includes(k.id))), k = pick(r, K), q = r(), cc = q < .5 ? c : [c[1], c[0], c[2]]; f[slot] = make(k.id, { c: k.slot === 'face' || r() < .2 ? k.c : cc, p: r() < .65 ? k.p : pick(r, PATS).id, f: k.f, e: canMark(k) && r() < .35 ? 'm' + pick(r, MARKS).id : '', l: 0 }); }; put('top', 1); if (!cutOf(f.top.k).full) put('legs', 1); put('feet', 1); put('outer', .45); put('head', .62); put('face', .3); put('neck', .25); put('hands', .2); put('back', .3); void who; return normFit(f); }
// Редкие находки: в готовых их нет
const RARE = `Корона пещерного короля=crown 7d5bb5,35e0d4 f3
Плащ северного сияния=cape 1f8a64,7d5bb5 p:gr f3
Сапоги из лавы=cowb 202426,e8772e p:fi f3
Доспехи древнего стража=armor 1f8a8a,e0ac38 p:or m:eye
Крылья феникса=wing ffb347 f3
Крылья ночной бабочки=bfly 35e0d4,1d1f2a,ea7fa3 f3
Шлем дракона=viking 7c2230,e0ac38,202426 p:sc
Плащ-невидимка=cape bfd9e0,ffffff p:ga f4
Золотые кроссовки=sneak e0ac38,f6f4ee,e0ac38 f2
Костюм золотого героя=hero2 e0ac38,202426,ffffff f2 m:star
Колпак архимага=wizard 7d5bb5,35e0d4 p:ga f3
Радужные крылья=bfly ffd060,ea7fa3,35e0d4 p:ra f3
Кристальная диадема=tiara 35e0d4,ffffff f3
Алмазные перчатки=gaunt bfe6f4,2f6fc1 f2
Чоха с золотым шитьём=chokha 1f2226,e0ac38,e0ac38 p:or
Звёздный скафандр=suit 2f2f7a,f2d15a,35e0d4 p:ga
Папаха снежного барса=papaha d9dcd6,202426 p:le
Мантия морской глубины=mantle 0f3b5a,35e0d4 p:sc`;
export const RARES = RARE.split('\n').map(s => { const [n, v] = s.split('='), w = one(v); return { n, w, code: code(w), rare: 1 }; });
// Находка по зерну: для свёртков, сундуков и кладов. luck 0…1 поднимает шанс редкой
export function find(seed, luck = 0) { const r = rng('find' + seed), q = r(); if (q < .1 + luck * .5) return pick(r, RARES); if (q < .7) { const x = pick(r, READY); return { n: x.n, w: x.w, code: x.code }; } const w = randomThing('f' + seed); return { n: '', w, code: code(w) }; }
