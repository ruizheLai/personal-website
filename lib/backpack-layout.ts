import { Box3, MathUtils, Vector3, type Object3D } from "three";

export const BACKPACK_ICON_SIZE = 0.24;

// Two clearly separated spatial clusters:
// Left/lower arc (0..2): Interests (Football, Basketball, Running)
// Upper/right cluster (3..5): Professional Skills (UI/UX Design, Product Design, AI Development)
const FAN = [
  [-0.74, 0.88, 0.05],
  [-0.86, 0.44, 0.07],
  [-0.54, 0.28, 0.08],
  [-0.22, 1.18, 0.02],
  [0.24, 0.94, 0.03],
  [-0.28, 0.64, 0.05],
] as const;

export function backpackLayout(bag: Object3D, small: boolean) {
  bag.updateWorldMatrix(true, true);
  const origin = bag.localToWorld(new Vector3(0, 0.55, 0.12));
  const targets = FAN.map(([x, y, z]) =>
    origin.clone().add(
      new Vector3(
        x * (small ? 0.72 : 1),
        small ? (y === 0.28 ? 0.24 : y) * 1.08 : y,
        z,
      ),
    ),
  );
  const bounds = new Box3().setFromObject(bag);
  targets.forEach(p =>
    bounds
      .expandByPoint(p.clone().add(new Vector3(-0.18, -0.24, -0.02)))
      .expandByPoint(p.clone().add(new Vector3(0.18, 0.15, 0.02))),
  );
  return { origin, targets, bounds };
}

export function backpackFlight(origin: Vector3, target: Vector3, progress: number, index: number, out = new Vector3()) {
  const p = MathUtils.clamp(progress, 0, 1);
  const rise = 1 - Math.pow(1 - p, 3);
  const spread = MathUtils.smoothstep(p, 0.26, 1);
  const arc = Math.sin(Math.PI * p);
  return out.set(
    origin.x + (target.x - origin.x) * spread + arc * (index - 2.5) * 0.008,
    origin.y + (target.y - origin.y) * rise,
    origin.z + (target.z - origin.z) * rise + arc * 0.025,
  );
}
