/* РаДар · маркетплейс: обложки сфер. RAMKART(id сферы) рисует знак сферы на сетке золотого сечения, когда у бизнеса или услуги нет своего фото */
(function () {
  const D = {
    it: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4M10 9l-2 2 2 2M14 9l2 2-2 2"/>', design: '<path d="M4 20l3.500-.8L19 7.700a2 2 0 0 0-2.800-2.800L4.800 16.500z"/><path d="M14.500 6.500l3 3M13 20h7"/>', promo: '<path d="M4 10v4l11 5V5z"/><path d="M4 10H3a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h1M7 15.500V20h3v-3.200M18 9a4 4 0 0 1 0 6"/>',
    estate: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M10 21v-6h4v6M9 11h.01M15 11h.01"/>', beauty: '<circle cx="6" cy="6" r="2.500"/><circle cx="6" cy="18" r="2.500"/><path d="M8 7.700L20 17M8 16.300L20 7"/>', food: '<path d="M6 3v7a2.500 2.500 0 0 0 5 0V3M8.500 3v18M17 21v-7M17 14c-2.500 0-3-2-3-5s1.500-6 3-6z"/>',
    study: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V16c3 3 9 3 12 0v-4.500M22 9v6"/>', psy: '<path d="M12 21v-4M8 17a6.500 6.500 0 1 1 8 0z"/><path d="M12 13c-3-1.700-3.500-5.500-1-5.500.7 0 1 .5 1 1 0-.5.300-1 1-1 2.500 0 2 3.800-1 5.500z"/>', health: '<path d="M2 12h5l2-5 4 10 2.500-7 1.500 2h5"/>',
    travel: '<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>', make: '<path d="M3 21V10l6 4v-4l6 4V5h6v16z"/><path d="M7 17.500h.01M12 17.500h.01M17 17.500h.01"/>', money: '<path d="M4 20V13M10 20V9M16 20v-6M22 20H2"/><path d="M4 8l6-4 6 4 5-5"/>', art: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2-.7-1.500.3-3 2-3H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M7.500 12h.01M9.500 8h.01M14 7.500h.01M17 11h.01"/>', other: '<path d="M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/>'
  };
  const icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[id] || D.other}</svg>`;
  /* поле 144 на 89: квадраты Фибоначчи и дуга через них, у каждой сферы свой поворот */
  window.RAMKART = id => { const i = Math.max(0, RAMARKET.CATS.findIndex(c => c.id === id)), c = (RAMARKET.byCat[id] || RAMARKET.byCat.other).c, fx = i % 2 ? -1 : 1, fy = i % 4 > 1 ? -1 : 1;
    return `<span class="mka" style="--c:${c}"><svg class="fi" viewBox="0 0 144 89" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="${c}" transform="translate(${fx < 0 ? 144 : 0} ${fy < 0 ? 89 : 0}) scale(${fx} ${fy})"><path d="M89 0v89M89 55h55M110 55v34M89 68h21" stroke-opacity=".28" stroke-width=".6"/><path d="M0 89A89 89 0 0 1 89 0A55 55 0 0 1 144 55A34 34 0 0 1 110 89A21 21 0 0 1 89 68A13 13 0 0 1 102 55" stroke-opacity=".6" stroke-width="1"/></g></svg>${icon(id)}</span>`; };
  window.RAMKICON = icon;
})();
