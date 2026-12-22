export function onDirt(x: number, z: number) {
  const a = Math.abs(x),
    b = Math.abs(z);
  return Math.hypot(a, b) < 12.2 || (a <= 1.4 && b <= 24.5) || (b <= 1.4 && a <= 23.5);
}
