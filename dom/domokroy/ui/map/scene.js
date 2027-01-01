// Настоящий ландшафт вокруг дома. Грузится, только если в проекте есть P.map; экран раздела лежит в index.js
import { landOf } from './land.js';
export default ({ P, B, view }) => landOf(view).set(P, B);
