// Важные провода короткой строкой: 'U1.D6>PX1.DIN J1.+>R1.1'. Остальные допишет autowire().
export const W = s => s.trim().split(/\s+/).map((x, i) => { const k = x.indexOf('>'); return { id: 'w' + (i + 1), a: x.slice(0, k), b: x.slice(k + 1) }; });
