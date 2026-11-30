export const projectCurves = [[0.44, 0.77], [1.15, 1.48]] as const;
export const projectStops = [0.17, 0.94, 1.64] as const;

export const unit = (x: number) => Math.min(1, Math.max(0, x));

export function glide(x: number) {
  const t = unit(x);
  return t * t * t * (t * (6 * t - 15) + 10);
}
