export const median = (xs: number[]) => {
  const sorted = xs.toSorted((a, b) => a - b);
  const i = Math.floor(xs.length / 2);
  return (sorted[i] + sorted[sorted.length - 1 - i]) / 2;
};
export const change = (a: number, b: number) => 100 * (b / a - 1);
