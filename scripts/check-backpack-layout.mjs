import assert from "node:assert/strict";
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, Vector3, Quaternion, OrthographicCamera } from "three";
import { backpackLayout, backpackFlight, BACKPACK_ICON_SIZE } from "../lib/backpack-layout.ts";
import { backpackCameraTarget } from "../lib/backpack-focus.ts";
import { BAG_CONTENT } from "../lib/secondary-config.ts";
import sharp from "sharp";

assert.equal(BAG_CONTENT.length, 6);
assert.equal(new Set(BAG_CONTENT.map(i => i.file)).size, 6);

const bag = new Group();
bag.position.set(-1.43, 0.02, 0.73);
const geo = new BoxGeometry(0.45, 0.65, 0.22);
const mat = new MeshBasicMaterial();
const mesh = new Mesh(geo, mat);
mesh.position.y = 0.325;
bag.add(mesh);

for (const small of [false, true]) {
  const layout = backpackLayout(bag, small);
  assert.equal(layout.targets.length, 6);
  for (const p of layout.targets) {
    assert.ok(p.y > layout.origin.y);
    assert.ok(layout.bounds.containsPoint(p));
    assert.ok(p.distanceTo(layout.origin) > 0.3);
  }
  assert.ok(layout.bounds.containsPoint(mesh.getWorldPosition(new Vector3())));
}

for (const item of BAG_CONTENT) {
  const m = await sharp("public/images/backpack-icons/" + item.file + ".webp").metadata();
  assert.ok(m.hasAlpha && m.width >= 180 && m.height >= 180, "transparent optimized WebP icon");
}

geo.dispose();
mat.dispose();
console.log("Six optimized WebP icon files, alpha channels, and world-space backpack bounds passed.");

assert.ok(BACKPACK_ICON_SIZE / 0.4 >= 0.55 && BACKPACK_ICON_SIZE / 0.4 <= 0.65, "miniature hover scale");
for (const small of [false, true]) {
  const layout = backpackLayout(bag, small);
  const savedTargets = layout.targets.map(p => p.toArray());
  assert.ok(new Set(layout.targets.map(p => p.x.toFixed(3))).size >= 5, "no fixed columns");
  assert.ok(new Set(layout.targets.map(p => p.y.toFixed(3))).size >= 5, "no fixed rows");
  layout.targets.forEach((target, i) => {
    assert.ok(backpackFlight(layout.origin, target, 0, i).distanceTo(layout.origin) < 1e-9, "shared opening origin");
    assert.ok(backpackFlight(layout.origin, target, 1, i).distanceTo(target) < 1e-9, "path reaches fixed fan target");
    const early = backpackFlight(layout.origin, target, 0.18, i);
    assert.ok(early.y > layout.origin.y + 0.1, "initial rise");
    assert.ok(Math.abs(early.x - layout.origin.x) < 0.02, "spread follows initial rise");
    let lastY = layout.origin.y;
    for (let step = 0; step <= 20; step++) {
      const p = backpackFlight(layout.origin, target, step / 20, i);
      assert.ok(p.y >= lastY - 1e-9);
      lastY = p.y;
    }
  });
  const home = new Vector3(0, 3.450000047683716, 8.5);
  const q = new Quaternion(-0.1566684991121292, 0, 0, 0.9876512885093689);
  const width = small ? 3.95 : 7.4;
  const height = width / (small ? 390 / 764 : 1440 / 820);
  const framing = backpackCameraTarget(home, q, layout.bounds, width, height, 1, small);
  assert.ok(framing.zoom > 1);
  if (!small) assert.ok(framing.position.distanceTo(home) < 0.1, "default desktop focus avoids a composition shift");
  const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 300);
  camera.position.copy(framing.position);
  camera.quaternion.copy(q);
  camera.zoom = framing.zoom;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  for (const p of layout.targets) {
    const screen = p.clone().project(camera);
    assert.ok(Math.abs(screen.x) < 0.97 && Math.abs(screen.y) < 0.97, "focused fan remains in view");
  }
  assert.deepEqual(layout.targets.map(p => p.toArray()), savedTargets, "focus does not reorganize icons");
}
console.log("Clustered fan, rise-before-spread path, optimized icons, and restrained shared-camera framing passed.");
