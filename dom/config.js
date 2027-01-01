// Настройки лендинга. Меняются здесь, страницу править не нужно.
window.LAND = {
  // true: блок виден на странице. Включать, когда режим выложен и проверен.
  ready: { drive: true, interior: true, sales: true },
  // Ссылки: ключ = data-to в index.html
  links: {
    app: 'domokroy/', house: 'domokroy/', cars: 'domokroy/#cars', items: 'domokroy/#predmet', plan: 'domokroy/#konstruktor', interior: 'domokroy/#obust', drive: 'domokroy/#cars-drive',
    yard: 'domokroy/#uchastok', sales: 'kupit/', salesCars: 'kupit/#tehnika', salesItems: 'kupit/#predmety',
    apps: 'apps/', styk: 'styk/', studio: 'studio/', register: 'cabinet/#register', login: 'cabinet/#login', cabinet: 'cabinet/', market: 'market/'
  }
};
// На claude.ai нет сервера: вход и маркетплейс скрыты, ссылки ведут на страницы приложений
if (document.querySelector('script[data-mode=claude]')) {
  const A = 'https://claude.ai/artifact/', D = A + '3JRap7TM8gjJVRRQUpbAzd';
  Object.assign(LAND.links, { app: D, house: D, cars: D + '#cars', items: D + '#predmet', plan: D + '#konstruktor', interior: D + '#obust', drive: D + '#cars-drive', yard: D + '#uchastok', sales: 'https://ra-dar.club/dom/kupit/', salesCars: 'https://ra-dar.club/dom/kupit/#tehnika', salesItems: 'https://ra-dar.club/dom/kupit/#predmety', apps: A + 'ADr4fKiZ8mhpjDJmpitcap', styk: A + 'LkLyQUDRZaAX8vTMzsJ9AY', studio: A + '1LbGQnAYH7M36kvFTwdMRy' });
}
