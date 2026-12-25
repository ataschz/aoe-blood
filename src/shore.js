// Shapes of rivers, ridges and lagoons, only to draw them. Maps are painted in
// the menus before the engine arrives. simulation/terrain.blood holds the rules
// and tests/terrain.test.js checks that both agree.
export const river = (z) =>
  2.25 * Math.sin((z - 14) * 0.185) + 1.15 * Math.sin((z - 14) * 0.27);
export const bridge = (z) => Math.abs(Math.abs(z) - 14) < 1.65;
export function shore(map, x, z) {
  if (map === 0)
    return Math.abs(x - river(z)) - 2.75 - 0.32 * Math.sin(z * 0.7);
  if (map === 2)
    return Math.max(
      Math.abs(x + Math.sin(z * 0.33) * 1.8) - 4.5,
      2.7 - Math.abs(z - 6),
      3.2 - Math.abs(z + 17),
    );
  if (map === 3)
    return Math.min(
      Math.hypot((x - 2) * 1.12, (z - 15) * 0.71) - 7.2,
      Math.hypot((x + 3) * 1.12, (z + 15) * 0.71) - 7.2,
    );
  return 100;
}
export function land(map, x, z, margin = 0) {
  return (
    Math.abs(x) < 39 - margin &&
    Math.abs(z) < 31 - margin &&
    (shore(map, x, z) > margin || (map === 0 && bridge(z) && margin < 0.6))
  );
}
