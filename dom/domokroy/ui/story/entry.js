// Пункт меню «Ещё» у домов: познакомиться с открытым домом через мини-игру
import { registerMenu } from '../shell.js';
registerMenu({ id: 'znakomstvo', n: 'Познакомиться с домом', group: 'Показать', icon: 'home', modes: ['dom'], run: () => { location.hash = 'syuzhet-moy'; } });
