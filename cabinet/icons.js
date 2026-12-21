/* РаДар · анимированные SVG-иконки граней и блоков. Анимации — в CSS (.ia-*) cabinet.html */
(function(){
const A='#FFB21A',S=(b)=>`<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const I={
 'Деньги':S(`<ellipse cx="32" cy="48" rx="16" ry="5"/><path d="M16 48v-6M48 48v-6"/><ellipse cx="32" cy="42" rx="16" ry="5"/><g class="ia-drop"><ellipse cx="32" cy="22" rx="12" ry="4" stroke="${A}"/><path d="M20 22v4a12 4 0 0024 0v-4" stroke="${A}"/></g><path class="ia-blink" d="M50 12l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="${A}" stroke="none"/>`),
 'Любовь и отношения':S(`<path class="ia-beat" d="M32 52S12 40 12 25a10 10 0 0120-4 10 10 0 0120 4c0 15-20 27-20 27z" stroke="${A}" fill="${A}" fill-opacity=".18"/><path class="ia-dash" d="M8 32h10l4-7 5 14 4-7h25" stroke-width="2.4"/>`),
 'Общение':S(`<path d="M10 14h30a4 4 0 014 4v14a4 4 0 01-4 4H24l-8 7v-7h-6a4 4 0 01-4-4V18a4 4 0 014-4z"/><path class="ia-float" d="M30 40h18l6 6v-6h2a2 2 0 002-2V28a2 2 0 00-2-2h-6" stroke="${A}"/><g fill="${A}" stroke="none"><circle class="ia-d1" cx="17" cy="25" r="2.5"/><circle class="ia-d2" cx="25" cy="25" r="2.5"/><circle class="ia-d3" cx="33" cy="25" r="2.5"/></g>`),
 'Движение':S(`<path class="ia-dash" d="M8 50c10 0 10-14 22-14s10-16 26-16" stroke="${A}" stroke-dasharray="5 6"/><circle class="ia-run" cx="8" cy="50" r="5" fill="${A}" stroke="none"/><path d="M50 14l6 6-6 6"/>`),
 'Материализация':S(`<g class="ia-spin-slow"><path d="M32 10l18 10v22L32 52 14 42V20z"/><path d="M14 20l18 10 18-10M32 30v22" stroke="${A}"/></g>`),
 'Обучение':S(`<path d="M8 16c8-4 16-4 24 2 8-6 16-6 24-2v32c-8-4-16-4-24 2-8-6-16-6-24-2z"/><path d="M32 18v32"/><path class="ia-flip" d="M32 18c6-4 12-4 18-2v28c-6-2-12-2-18 2" stroke="${A}" fill="${A}" fill-opacity=".15"/>`),
 'Роль в команде':S(`<circle cx="32" cy="16" r="6" stroke="${A}" class="ia-beat"/><circle cx="14" cy="44" r="6"/><circle cx="50" cy="44" r="6"/><path class="ia-dash" d="M28 21l-10 18M36 21l10 18M20 44h24" stroke-dasharray="4 4"/>`),
 'Творчество':S(`<path d="M42 10l12 12-22 22-12 2 2-12z"/><path d="M38 14l12 12"/><path class="ia-blink" d="M14 48c-4 0-6 3-6 6 4 0 10-1 10-6" stroke="${A}" fill="${A}"/><g class="ia-spin" style="transform-origin:50px 50px"><path d="M50 44v12M44 50h12" stroke="${A}"/></g>`),
 'Места силы':S(`<circle class="ia-rise" cx="44" cy="20" r="7" stroke="${A}" fill="${A}" fill-opacity=".25"/><path d="M6 52l16-24 10 14 8-10 18 20z"/><path d="M6 52h52"/>`),
 'Ритм и время':S(`<path class="ia-wave" d="M4 32c6-14 10-14 14 0s8 14 14 0 10-14 14 0 8 14 14 0" stroke="${A}"/><path d="M4 50h56" stroke-opacity=".4"/>`),
 'Сигнал тела':S(`<circle cx="32" cy="12" r="5"/><path d="M32 18v18M20 26h24M32 36l-8 16M32 36l8 16"/><circle class="ia-ping" cx="32" cy="28" r="10" stroke="${A}"/>`),
 'Кто дополняет':S(`<circle class="ia-l" cx="24" cy="32" r="13"/><circle class="ia-r" cx="40" cy="32" r="13" stroke="${A}"/><path d="M32 23a13 13 0 010 18" stroke="${A}" stroke-width="4"/>`),
 /* блоки */
 'psy':S(`<circle cx="16" cy="32" r="8" stroke="#7CE0B0" class="ia-beat"/><circle cx="32" cy="32" r="8" stroke="${A}"/><circle cx="48" cy="32" r="8" stroke="#FF6B5A"/><path class="ia-dash" d="M24 32h0M40 32h0"/>`),
 'year':S(`<circle cx="32" cy="32" r="22" stroke-opacity=".3"/><path class="ia-spin-slow" d="M32 10a22 22 0 0122 22" stroke="${A}" stroke-width="4"/><circle cx="32" cy="32" r="3" fill="${A}" stroke="none"/>`),
 'biz':S(`<path d="M10 54V24l14-8v38M24 54V12l18 8v34M42 54V30l12 6v18"/><path d="M6 54h52"/><path class="ia-blink" d="M30 24h6M30 32h6M30 40h6" stroke="${A}"/>`),
 'work':S(`<rect x="10" y="20" width="44" height="30" rx="5"/><path d="M24 20v-6h16v6"/><path class="ia-dash" d="M10 34h44" stroke="${A}"/>`),
 'deep':S(`<circle cx="32" cy="32" r="22"/><circle class="ia-ping" cx="32" cy="32" r="12" stroke="${A}"/><circle cx="32" cy="32" r="3" fill="${A}" stroke="none"/>`),
 'money':S(`<path d="M8 46l14-14 10 10 22-22"/><path d="M44 20h10v10" stroke="${A}"/><path class="ia-dash" d="M8 46l14-14 10 10 22-22" stroke="${A}"/>`),
 'love':S(`<path class="ia-beat" d="M32 50S14 39 14 26a9 9 0 0118-3 9 9 0 0118 3c0 13-18 24-18 24z" stroke="${A}"/>`),
 'energy':S(`<path class="ia-blink" d="M36 6L14 36h16l-4 22 22-30H32z" stroke="${A}" fill="${A}" fill-opacity=".2"/>`),
 'grow':S(`<path d="M32 56V28"/><path class="ia-sway" d="M32 36c-12 0-18-8-18-18 12 0 18 8 18 18zM32 30c0-10 6-18 18-18 0 10-6 18-18 18z" stroke="${A}" fill="${A}" fill-opacity=".15"/>`),
 'links':S(`<circle cx="32" cy="32" r="24" stroke-opacity=".3"/><circle cx="32" cy="32" r="14" stroke-opacity=".3"/><g class="ia-spin"><path d="M32 32L32 8a24 24 0 0117 7z" fill="${A}" fill-opacity=".35" stroke="none"/></g><circle cx="44" cy="22" r="3" fill="${A}" stroke="none" class="ia-blink"/><circle cx="22" cy="40" r="3" fill="currentColor" stroke="none"/>`),
 'room':S(`<rect x="8" y="12" width="48" height="34" rx="8"/><path d="M22 46l-6 8M42 46l6 8"/><g stroke="${A}"><path class="ia-bar1" d="M24 36V24"/><path class="ia-bar2" d="M32 36V18"/><path class="ia-bar3" d="M40 36V26"/></g>`)
};
window.RICON=k=>I[k]||I['deep'];
})();
