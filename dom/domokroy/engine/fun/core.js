// Ачивки: список, подсчёт и слияние. Без DOM и без three.js, можно вызывать на сервере и в тестах.
// Состояние: { v:1, got:{id: время}, c:{счётчик: число}, best:{ключ: секунды}, s:{набор:[значения]} }
// Прогресс берётся из сохранённых проектов (facts) и счётчиков действий (c, s, best), поэтому старые проекты тоже засчитываются.
export const TIERS = [null, { n: 'Дерево', xp: 10 }, { n: 'Сталь', xp: 25 }, { n: 'Латунь', xp: 50 }, { n: 'Золото', xp: 100 }];
export const LEVELS = [[0, 'Стажёр'], [60, 'Подмастерье'], [150, 'Плотник'], [300, 'Мастер'], [520, 'Бригадир'], [800, 'Прораб'], [1150, 'Инженер'], [1600, 'Главный инженер'], [2100, 'Архитектор'], [2700, 'Легенда стройки']];
export const GROUPS = { start: 'Начало', house: 'Дома', cars: 'Техника', items: 'Предметы', speed: 'Сборка на время', shop: 'Мастерская', eco: 'Экосистема', rhythm: 'Ритм', secret: 'Секретные' };

const has = (a, ...v) => v.some(x => (a || []).includes(x)) ? 1 : 0, n = a => (a || []).length;
// [id, группа, ступень, значок, название, что сказать, как получить, функция(S, F) → сделано, цель, {sec: секретная, mod: нужен раздел}]
const L = [
  // начало
  ['first-house', 'start', 1, 'house', 'Первый дом', 'Был пустой участок. Теперь там дом, и он ваш.', 'Измените любой дом, он сохранится сам', (S, F) => F.houses, 1],
  ['first-car', 'start', 1, 'car', 'Ключ на старт', 'Мотор стоит, колёса на месте. Гараж официально открыт.', 'Соберите первую машину', (S, F) => F.cars, 1],
  ['first-item', 'start', 1, 'chair', 'Своими руками', 'Вчера вы бы это купили. Сегодня спроектировали.', 'Создайте первый предмет', (S, F) => F.items, 1],
  ['trio', 'start', 2, 'stack', 'Полный набор', 'Дом, машина и вещь в дом. Дальше только город.', 'Сделайте дом, машину и предмет', (S, F) => Math.min(1, F.houses) + Math.min(1, F.cars) + Math.min(1, F.items), 3],
  ['tour', 'start', 1, 'compass', 'Осмотрелся', 'Теперь вы знаете, где что лежит. Инструмент под рукой.', 'Загляните в 12 разделов', S => n(S.s.tab), 12],
  ['look-inside', 'start', 1, 'lens', 'А что внутри?', 'Правильный вопрос. С него начинаются все инженеры.', 'Откройте карточку любой детали', S => S.c.part, 1],
  ['first-build', 'start', 1, 'play', 'Смотрю и не отрываюсь', 'Сотни деталей встали на место, и ни одной лишней.', 'Досмотрите сборку до конца', S => S.c.build, 1],
  // дома
  ['houses-5', 'house', 2, 'house', 'Улица имени меня', 'Пять домов. Пора придумывать название улице.', 'Сохраните 5 домов', (S, F) => F.houses, 5],
  ['houses-15', 'house', 4, 'city', 'Застройщик', 'Пятнадцать проектов. У некоторых бюро портфолио скромнее.', 'Сохраните 15 домов', (S, F) => F.houses, 15],
  ['presets-10', 'house', 3, 'grid', 'Примерил всё', 'Десять разных домов, и вы уже точно знаете, чего хотите.', 'Поработайте с 10 разными готовыми домами', (S, F) => n(F.presets), 10],
  ['big-200', 'house', 2, 'ruler', 'Есть где разгуляться', 'Двести квадратов. Прятки выходят на новый уровень.', 'Откройте свой дом площадью от 200 м²', S => S.c.area, 200],
  ['big-600', 'house', 4, 'ruler', 'Масштаб', 'Шестьсот квадратов. Тут уже нужен план эвакуации и самокат.', 'Откройте свой дом площадью от 600 м²', S => S.c.area, 600],
  ['parts-10k', 'house', 4, 'bolt', 'Десять тысяч деталей', 'И каждая знает своё место. Вот это порядок.', 'Дом, в котором от 10 000 деталей', S => S.c.parts, 10000],
  ['tiny', 'house', 2, 'house', 'Малый, да удалый', 'До двадцати квадратов, и всё поместилось.', 'Свой дом до 20 м²', S => S.c.tiny, 1],
  ['windows-10', 'house', 1, 'window', 'Да будет свет', 'Десять проёмов. Солнце теперь заходит без стука.', 'Сделайте в доме 10 окон и дверей', (S, F) => F.openings, 10],
  ['windows-30', 'house', 3, 'window', 'Мойщик окон плачет', 'Тридцать проёмов. Красиво! Только купите хороший скребок.', 'Сделайте в доме 30 окон и дверей', (S, F) => F.openings, 30],
  ['panorama', 'house', 2, 'window', 'Вид на миллион', 'Стекло до пола. Телевизор можно не вешать.', 'Поставьте панораму в пол или во всю стену', (S, F) => F.pano, 1],
  ['round-window', 'house', 1, 'circle', 'Иллюминатор', 'Круглое окно. Дом сразу стал немного кораблём.', 'Поставьте круглое, арочное или шестигранное окно', (S, F) => F.round, 1],
  ['two-floors', 'house', 1, 'stairs', 'Выше только крыша', 'Второй этаж есть. Фитнес на лестнице включён.', 'Дом в два этажа', (S, F) => F.floors, 2],
  ['dome', 'house', 2, 'dome', 'Без углов', 'Купол держит сам себя. Буратино бы сюда не пустили.', 'Соберите купол, зом или кристалл', (S, F) => has(F.fams, 'dome', 'zome', 'crystal'), 1],
  ['nomad', 'house', 2, 'tent', 'Кочевник', 'Юрта или типи. Дом там, где поставил.', 'Соберите юрту или типи', (S, F) => has(F.fams, 'yurt', 'tipi'), 1],
  ['forms-6', 'house', 3, 'shapes', 'Не квадратно', 'Шесть разных конструкций. Прямые углы нервно курят.', 'Попробуйте 6 типов построек', (S, F) => n(F.fams.filter(f => ['house', 'plan', 'ngon', 'dome', 'zome', 'crystal', 'barrel', 'yurt', 'tipi'].includes(f))), 6],
  ['plan-own', 'house', 2, 'pencil', 'Сам себе архитектор', 'Дом по своему плану. Не из каталога, из головы.', 'Сделайте дом в «Конструкторе»', (S, F) => has(F.fams, 'plan'), 1],
  ['found-5', 'house', 2, 'layers', 'Твёрдая почва', 'Пять фундаментов. Вас теперь не сдвинуть.', 'Попробуйте 5 видов фундамента', (S, F) => n(F.founds), 5],
  ['found-10', 'house', 3, 'layers', 'Копаю глубже', 'Десять фундаментов. Геологи передают привет.', 'Попробуйте 10 видов фундамента', (S, F) => n(F.founds), 10],
  ['walls-5', 'house', 2, 'wall', 'Стенка на стенку', 'Пять видов стен. Соседей не слышно ни в одной.', 'Попробуйте 5 систем стен', (S, F) => n(F.walls), 5],
  ['places-5', 'house', 2, 'pin', 'Дом с видами', 'Пять мест. Риелторы кусают локти.', 'Поставьте дома в 5 разных местах', (S, F) => n(F.locs), 5],
  ['mountain', 'house', 2, 'mount', 'Выше облаков', 'Дом на склоне стоит ровно. Горы согласились.', 'Поставьте дом на склон круче 10°', S => S.c.slope, 10],
  ['night-house', 'house', 1, 'moon', 'Свет в окне', 'Ночь, тишина, и в вашем доме горит свет.', 'Включите в доме ночь или сумерки', (S, F) => has(F.lights, 'night', 'dusk'), 1],
  ['weather', 'house', 2, 'cloud', 'Нет плохой погоды', 'Дождь, снег, туман. Дом даже не чихнул.', 'Проверьте дом в дождь, снег и туман', (S, F) => has(F.skies, 'rain') + has(F.skies, 'snow') + has(F.skies, 'fog'), 3],
  ['village', 'house', 3, 'city', 'Глава района', 'Восемь построек на участке. Пора выбирать старосту.', 'Соберите участок из 8 построек и объектов', (S, F) => F.mods, 8],
  ['spa', 'house', 2, 'drop', 'С лёгким паром', 'Чан греется, дела подождут.', 'Поставьте банный чан или бочку', (S, F) => has(F.fams, 'tub', 'barrel'), 1],
  ['campfire', 'house', 1, 'fire', 'Посидим у костра', 'Гитару несите сами.', 'Сделайте костровую зону', (S, F) => has(F.fams, 'fire'), 1],
  ['water-side', 'house', 2, 'wave', 'Дом у воды', 'Озеро выкопали сами. Караси в пути.', 'Сделайте озеро или пирс', (S, F) => has(F.fams, 'pond', 'pier'), 1],
  ['cities-5', 'house', 2, 'globe', 'География', 'Пять городов. Дом везде чувствует себя местным.', 'Рассчитайте дома для 5 городов', (S, F) => n(F.cities), 5],
  // техника
  ['cars-5', 'cars', 2, 'car', 'Автопарк', 'Пять машин. Гаража уже маловато.', 'Сохраните 5 машин', (S, F) => F.cars, 5],
  ['cars-12', 'cars', 4, 'car', 'Свой завод', 'Двенадцать машин. Можно открывать конвейер.', 'Сохраните 12 машин', (S, F) => F.cars, 12],
  ['types-4', 'cars', 2, 'wheel', 'Всё, что движется', 'Четыре разных типа. Права категории «всё».', 'Соберите 4 типа техники', (S, F) => n(F.types), 4],
  ['types-all', 'cars', 4, 'trophy', 'Коллекционер', 'Все девять типов. Таких гаражей единицы.', 'Соберите все 9 типов техники', (S, F) => n(F.types), 9],
  ['engines-6', 'cars', 3, 'engine', 'Моторист', 'Шесть моторов. Вы узнаёте их по звуку.', 'Поставьте 6 разных моторов', (S, F) => n(F.engs), 6],
  ['electric', 'cars', 2, 'zap', 'Тихий ход', 'Ни дыма, ни рёва, а разгон вжимает в кресло.', 'Поставьте электромотор', (S, F) => has(F.engs, 'qs138', 'leaf'), 1],
  ['lada-heart', 'cars', 2, 'engine', 'Сердце от Жигулей', 'Заведётся. Всегда заводилось.', 'Поставьте мотор ВАЗ', (S, F) => has(F.engs, 'vaz83', 'vaz126'), 1],
  ['splash', 'cars', 2, 'wave', 'По воде как посуху', 'Дороги закончились, а вы нет.', 'Соберите водную технику', (S, F) => has(F.types, 'jet', 'jetcar', 'jetboat'), 1],
  ['captain', 'cars', 2, 'wave', 'Капитан', 'Команда на борту, курс проложен. Чайки отдают честь.', 'Соберите джет-катер', (S, F) => has(F.types, 'jetboat'), 1],
  ['salon', 'cars', 1, 'chair', 'Посидеть внутри', 'Кресло, руль, приборы. Выходить уже не хочется.', 'Загляните в «Салон» своей машины', S => has(S.s.tab, 'cars-salon'), 1],
  ['two-wheels', 'cars', 1, 'wheel', 'Два колеса', 'Ветер в лицо включён в комплектацию.', 'Соберите мотоцикл', (S, F) => has(F.types, 'moto'), 1],
  ['super', 'cars', 2, 'flag', 'Низко и быстро', 'Клиренс с ладонь, вид на миллион.', 'Соберите мини-суперкар', (S, F) => has(F.types, 'super'), 1],
  ['style', 'cars', 1, 'brush', 'Мой цвет', 'Такую на парковке не потеряешь.', 'Выберите машине рисунок кузова', (S, F) => F.painted, 1],
  ['drive', 'cars', 1, 'road', 'Поехали!', 'Сами собрали, сами за рулём. Лучшее чувство.', 'Выйдите на тест-драйв', S => S.c.drive, 1],
  ['drive-10', 'cars', 3, 'road', 'Испытатель', 'Десять выездов. Подвеска вас узнаёт.', 'Выйдите на тест-драйв 10 раз', S => S.c.drive, 10],
  // предметы
  ['items-5', 'items', 2, 'chair', 'Мебельный цех', 'Пять предметов. Опилки в волосах вам идут.', 'Сохраните 5 проектов с предметами', (S, F) => F.items, 5],
  ['items-15', 'items', 4, 'chair', 'Фабрика', 'Пятнадцать проектов. Пора заводить каталог.', 'Сохраните 15 проектов с предметами', (S, F) => F.items, 15],
  ['scene-4', 'items', 2, 'stack', 'Гарнитур', 'Четыре предмета в одной сцене. Это уже интерьер.', 'Соберите сцену из 4 предметов', (S, F) => F.scene, 4],
  ['from-photo', 'items', 2, 'camera', 'С картинки в жизнь', 'Было фото, стали детали. Фокус без фокуса.', 'Создайте предмет по фото', (S, F) => F.photo, 1],
  ['own-model', 'items', 2, 'cube', 'Со своим', 'Ваша 3D-модель в деле.', 'Загрузите свою 3D-модель', (S, F) => F.mesh, 1],
  ['mats-5', 'items', 2, 'layers', 'Пять материалов', 'Дерево, металл, пластик. Вы со всеми на «ты».', 'Используйте 5 материалов в предметах', (S, F) => n(F.mats), 5],
  ['tested', 'items', 1, 'weight', 'А выдержит?', 'Проверили до того, как сесть. Мудро.', 'Загляните в «Испытания»', S => has(S.s.tab, 'predmet-test'), 1],
  // сборка на время
  ['quiz-1', 'speed', 1, 'timer', 'Первая смена', 'Собрали сами, по порядку. Каску можно оставить себе.', 'Пройдите сборку на время', S => S.c.quiz, 1],
  ['quiz-clean', 'speed', 2, 'check', 'Ни одного лишнего движения', 'Без ошибок и подсказок. Чертёж у вас в голове.', 'Соберите без ошибок и подсказок', S => S.c.clean, 1],
  ['quiz-30', 'speed', 2, 'timer', 'Быстрые руки', 'Меньше тридцати секунд. Инструмент ещё не остыл.', 'Соберите проект из 6 и более этапов за 30 секунд', S => S.best.any6 ? Math.min(1, 30 / S.best.any6) : 0, 1],
  ['quiz-15', 'speed', 4, 'rocket', 'Быстрее чертежа', 'Меньше пятнадцати секунд! Проверьте, не дымится ли мышка.', 'Соберите проект из 6 и более этапов за 15 секунд', S => S.best.any6 ? Math.min(1, 15 / S.best.any6) : 0, 1],
  ['quiz-trio', 'speed', 3, 'stack', 'Универсал', 'Дом, машина, предмет. Дайте вам время, соберёте и ракету.', 'Соберите на время дом, машину и предмет', S => n(S.s.quiz), 3],
  ['quiz-10', 'speed', 3, 'timer', 'Смена за сменой', 'Десять сборок. Бригада зовёт вас по отчеству.', 'Пройдите сборку на время 10 раз', S => S.c.quiz, 10],
  ['record', 'speed', 2, 'flag', 'Сам себя обогнал', 'Вчерашний вы остался позади.', 'Побейте свой рекорд', S => S.c.record, 1],
  ['builds-10', 'speed', 2, 'play', 'Сеанс повторим', 'Десять сборок подряд, и всё равно красиво.', 'Досмотрите 10 сборок', S => S.c.build, 10],
  // мастерская
  ['file-1', 'shop', 1, 'file', 'Можно пилить', 'Файл ушёл в мир. Теперь это не картинка, а задание цеху.', 'Скачайте любой файл', S => S.c.file, 1],
  ['file-20', 'shop', 3, 'file', 'Архивариус', 'Двадцать файлов. Станок просит кофе.', 'Скачайте 20 файлов', S => S.c.file, 20],
  ['formats-5', 'shop', 3, 'shapes', 'Полиглот', 'Пять форматов. Вы говорите с любым станком на его языке.', 'Скачайте файлы 5 разных форматов', S => n(S.s.ext), 5],
  ['parts-25', 'shop', 2, 'lens', 'До винтика', 'Двадцать пять деталей изучено. Болт М8 кивает вам как старому знакомому.', 'Откройте 25 карточек деталей', S => S.c.part, 25],
  ['parts-100', 'shop', 4, 'bolt', 'Вижу насквозь', 'Сто карточек. Вы теперь сами немного чертёж.', 'Откройте 100 карточек деталей', S => S.c.part, 100],
  ['drawings', 'shop', 1, 'pencil', 'Читаю чертежи', 'Линии, размеры, марки. И всё понятно.', 'Откройте чертежи дома, машины или предмета', S => has(S.s.tab, 'chertezhi', 'cars-chertezhi', 'predmet-chertezhi'), 1],
  ['budget', 'shop', 2, 'coin', 'Копейка к копейке', 'Смета под контролем. Прораб в шоке.', 'Внесите расход в смету дома', (S, F) => F.ledger, 1],
  ['edits-100', 'shop', 2, 'hammer', 'Ещё чуть-чуть', 'Сто правок. Идеал уже видно с крыльца.', 'Сохраните 100 правок', S => S.c.save, 100],
  ['edits-1000', 'shop', 4, 'hammer', 'Доведено до ума', 'Тысяча правок. Вот так и рождаются шедевры.', 'Сохраните 1000 правок', S => S.c.save, 1000],
  ['poster', 'shop', 1, 'camera', 'Покажу друзьям', 'Карточка сборки готова. Пусть завидуют.', 'Скачайте картинку с результатом сборки', S => S.c.poster, 1],
  // экосистема
  ['furnished', 'eco', 2, 'chair', 'Новоселье', 'Мебель на месте. Кто несёт кота?', 'Обставьте дом: 10 вещей', (S, F) => F.interior, 10, { mod: 'obust' }],
  ['garden', 'eco', 2, 'tree', 'Посадил дерево', 'Дом есть, дерево есть. Дальше по списку.', 'Поставьте 10 деревьев, фонарей или другого декора на участке', (S, F) => F.yard, 10, { mod: 'uchastok' }],
  ['director', 'eco', 2, 'clap', 'Камера, мотор!', 'Первый ролик снят. Оскар протирают.', 'Сохраните ролик о своём проекте', (S, F) => F.films, 1, { mod: 'syomka' }],
  ['director-5', 'eco', 4, 'clap', 'Киностудия', 'Пять роликов. Титры уже не помещаются.', 'Сохраните 5 роликов', (S, F) => F.films, 5, { mod: 'syomka' }],
  ['parked', 'eco', 3, 'car', 'Машина у дома', 'Своя машина у своего дома. Всё сделано вами.', 'Поставьте свою технику рядом с домом', (S, F) => F.carAtHome, 1, { mod: 'things' }],
  ['published', 'eco', 2, 'globe', 'Выход в свет', 'Работа в маркетплейсе. Мир стал чуть красивее.', 'Опубликуйте работу в маркетплейсе', S => S.c.publish, 1, { mod: 'acc' }],
  ['member', 'eco', 1, 'key', 'Свой человек', 'Ключи от кабинета ваши. Проекты не потеряются.', 'Войдите в аккаунт', S => S.c.login, 1, { mod: 'acc' }],
  // ритм
  ['days-3', 'rhythm', 1, 'sun', 'Вошёл во вкус', 'Три дня на площадке. Вас уже ждут.', 'Заходите 3 разных дня', S => n(S.s.day), 3],
  ['days-10', 'rhythm', 3, 'sun', 'Как на работу', 'Десять дней. Только с удовольствием.', 'Заходите 10 разных дней', S => n(S.s.day), 10],
  ['streak-5', 'rhythm', 3, 'fire', 'Пять дней огня', 'Пять дней подряд. Разогнались, не остановить.', 'Заходите 5 дней подряд', S => streak(S.s.day), 5],
  ['morning', 'rhythm', 1, 'sun', 'Ранняя пташка', 'Ещё роса на траве, а вы уже строите.', 'Сохраните проект между 5 и 8 утра', S => S.c.early, 1],
  ['evening', 'rhythm', 1, 'moon', 'Ночная смена', 'Город спит, а дом растёт.', 'Сохраните проект между полуночью и 5 утра', S => S.c.late, 1],
  // секретные
  ['new-year', 'secret', 3, 'star', 'Первый гвоздь года', 'Все доедают салаты, а вы строите. Год будет ваш.', 'Сохраните проект с 1 по 7 января', S => S.c.newyear, 1, { sec: 1 }],
  ['no-openings', 'secret', 2, 'wall', 'Бункер', 'Ни окна, ни двери. А как вы собираетесь выходить?', 'Дом без единого проёма', (S, F) => F.bunker, 1, { sec: 1 }],
  ['skids', 'secret', 2, 'house', 'Переезжаем', 'Дом на полозьях. Надоел вид, подвинули дом.', 'Поставьте дом на полозья', (S, F) => has(F.founds, 'skids'), 1, { sec: 1 }],
  ['hobbit', 'secret', 2, 'circle', 'Не опоздать к ужину', 'Круглая дверь. Волшебники стучат посохом.', 'Поставьте круглую дверь', (S, F) => has(F.ops, 'drd'), 1, { sec: 1 }],
  ['wrong-5', 'secret', 1, 'hammer', 'Крыша раньше стен', 'Пять ошибок за одну сборку. Смело! Зато теперь запомнится.', 'Ошибитесь 5 раз в одной сборке', S => S.c.clumsy, 1, { sec: 1 }],
  ['half-collection', 'secret', 4, 'trophy', 'Половина сундука', 'Половина коллекции собрана. Вторая уже нервничает.', 'Откройте половину ачивок', S => n(Object.keys(S.got).filter(k => BY[k] && k !== 'half-collection')), 43, { sec: 1 }]
];
// Подсказка к секретной, пока она закрыта
const HINT = { 'new-year': 'Связана с одним праздником', 'no-openings': 'Дом, из которого не выйти', skids: 'Дом, который может уехать', hobbit: 'Вход для невысоких путешественников', 'wrong-5': 'Даётся за упорство, а не за точность', 'half-collection': 'Для настоящих коллекционеров' };
export const ACH = L.map(([id, g, tier, ico, t, say, how, f, goal, o = {}]) => ({ id, g, tier, ico, t, say, how, f, goal, xp: TIERS[tier].xp, hint: HINT[id], ...o }));
export const BY = Object.fromEntries(ACH.map(a => [a.id, a])); BY['half-collection'].goal = Math.ceil(ACH.length / 2);

const DAY = 864e5, key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayKey = (t = Date.now()) => key(new Date(t));
export function streak(days) { const l = [...new Set(days || [])].map(d => Date.parse(d + 'T00:00:00Z') / DAY).sort((a, b) => a - b); let best = 0, k = 0; l.forEach((d, i) => { k = i && d - l[i - 1] === 1 ? k + 1 : 1; best = Math.max(best, k); }); return best; }

export const empty = () => ({ v: 1, got: {}, c: {}, best: {}, s: {} });
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, nums = o => Object.fromEntries(Object.entries(obj(o)).filter(([, v]) => Number.isFinite(v)));
export function check(x) { const o = obj(x); return { v: 1, got: nums(o.got), c: nums(o.c), best: nums(o.best), s: Object.fromEntries(Object.entries(obj(o.s)).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, [...new Set(v.filter(q => typeof q === 'string'))].slice(-400)])) }; }
export function merge(a, b) { // две вкладки или два устройства: ничего не теряется
  a = check(a); b = check(b); const o = check(a);
  for (const k in b.got) o.got[k] = Math.min(o.got[k] ?? Infinity, b.got[k]); for (const k in b.c) o.c[k] = Math.max(o.c[k] ?? 0, b.c[k]); for (const k in b.best) o.best[k] = Math.min(o.best[k] ?? Infinity, b.best[k]); for (const k in b.s) o.s[k] = [...new Set([...(o.s[k] || []), ...b.s[k]])].slice(-400); return o;
}

// Что видно из сохранённых проектов. list: [{ id, data }] из ui/store.js
const PANO = /^(wall|wpf|wfl|wfl4|wfa|wp4|wp6|dfl|dfl5)$/, ROUND = /^(wrd|wrb2|warc|whex|woct|wbar)$/, ENCLOSED = ['house', 'plan', 'ngon'];
// base(код готового дома) → его исходный проект: то, что уже было в готовом доме, своим не считается
export function facts(list, base) {
  const F = { houses: 0, cars: 0, items: 0, presets: [], openings: 0, pano: 0, round: 0, floors: 0, fams: [], founds: [], walls: [], locs: [], lights: [], skies: [], mods: 0, cities: [], ledger: 0, bunker: 0, ops: [], types: [], engs: [], painted: 0, scene: 0, photo: 0, mesh: 0, mats: [], interior: 0, yard: 0, films: 0, carAtHome: 0 }, add = (k, v) => { if (v != null && v !== '' && !F[k].includes(v)) F[k].push(v); }, top = (k, v) => { F[k] = Math.max(F[k], v || 0); };
  for (const r of list || []) try {
    const d = r?.data; if (!d) continue; F.films += n(d.films);
    if (d.kind === 'cars') { F.cars++; add('types', d.type); add('engs', d.eng); if (d.pat && d.pat !== 'none') F.painted = 1; continue; }
    if (d.kind === 'items') { F.items++; top('scene', n(d.items)); for (const i of d.items || []) { if (i.photo) F.photo = 1; for (const p of i.spec?.parts || []) { add('mats', p.mat); if (p.type === 'mesh') F.mesh = 1; } } continue; }
    if (!Array.isArray(d.mods)) continue; F.houses++; add('presets', d.preset); add('cities', d.city); add('locs', d.site?.loc); add('lights', d.site?.light); if (d.site) { const h = d.site.hour; if (h != null && (h >= 21 || h < 5)) add('lights', 'night'); add('skies', d.site.sky || { rain: 'rain', snow: 'snow', fog: 'fog' }[d.site.light]); }
    top('mods', d.mods.length); F.ledger += n(d.ledger); top('interior', n(d.interior?.items)); top('yard', n(d.yard?.items)); if ((d.things?.list || []).some(t => d.things.assets?.[t.a]?.kind === 'cars')) F.carAtHome = 1;
    const was = {}, had = (base && d.preset && base(d.preset)?.mods) || []; let glass = had.some(m => Object.values(m.p?.sys || {}).includes('glass')); for (const m of had) for (const o of m.openings || []) was[o.type] = (was[o.type] || 0) + 1;
    let all = 0, closed = 0; for (const m of d.mods) { const p = m.p || {}, O = m.openings || []; add('fams', m.fam); if (ENCLOSED.includes(m.fam)) { closed++; add('founds', p.found); add('walls', p.wall); top('floors', p.floors); } all += O.length; for (const o of O) { if (was[o.type]-- > 0) continue; add('ops', o.type); if (PANO.test(o.type)) F.pano = 1; if (ROUND.test(o.type)) F.round = 1; } if (!glass && Object.values(p.sys || {}).includes('glass')) F.pano = 1; } top('openings', all); if (closed && closed === d.mods.length && !all && d.mods.every(m => !Object.keys(m.p?.sys || {}).length && !n(m.p?.bays) && !n(m.p?.arcs))) F.bunker = 1;
  } catch { /* чужой или старый проект не мешает остальным */ }
  return F;
}
export const progress = (a, S, F) => { let v = 0; try { v = +a.f(S, F) || 0; } catch { /* нет данных */ } return { v: Math.min(v, a.goal), goal: a.goal, k: Math.min(1, v / a.goal) }; };
// Отметить новые. Возвращает список только что открытых
export function unlock(S, F, now = Date.now(), ok = () => true) { const out = []; for (let pass = 0; pass < 2; pass++) for (const a of ACH) if (!S.got[a.id] && ok(a) && progress(a, S, F).k >= 1) { S.got[a.id] = now; out.push(a); } return out; }
export const xp = S => Object.keys(S.got).reduce((s, k) => s + (BY[k]?.xp || 0), 0);
export function level(x) { let i = 0; while (i < LEVELS.length - 1 && x >= LEVELS[i + 1][0]) i++; const a = LEVELS[i], b = LEVELS[i + 1]; return { i, n: a[1], from: a[0], to: b?.[0] ?? null, next: b?.[1] ?? null, k: b ? (x - a[0]) / (b[0] - a[0]) : 1, x }; }
