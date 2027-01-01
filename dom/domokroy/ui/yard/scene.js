// Участок в сцене дома. Грузится, только если в проекте есть P.yard; сам режим лежит в index.js
import { layerOf } from './layer.js';
export default async ({ P, B, view }) => layerOf(view).set(P, B);
