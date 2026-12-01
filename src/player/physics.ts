import { PLAYER, TABLE } from "../core/config.ts";
/** Swept, axis-separated circle/AABB resolution. Substeps prevent tunneling. */
export function resolveMovement(
  x: number,
  z: number,
  dx: number,
  dz: number,
): [number, number] {
  const r = PLAYER.radius;
  const ex = TABLE.width / 2 + r,
    ez = TABLE.length / 2 + r;
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.08),
  );
  for (let i = 0; i < steps; i++) {
    let nx = Math.max(-PLAYER.maxX, Math.min(PLAYER.maxX, x + dx / steps));
    if (Math.abs(z) < ez && Math.abs(nx) < ex) nx = x >= 0 ? ex : -ex;
    x = nx;
    let nz = Math.max(PLAYER.minZ, Math.min(PLAYER.maxZ, z + dz / steps));
    if (Math.abs(x) < ex && Math.abs(nz) < ez) nz = ez;
    z = nz;
  }
  return [x, z];
}
