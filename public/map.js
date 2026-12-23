// metres, Y up. Blue looks down +X, its right is +Z.
export const bases = [-20, 20],
  side = (i) => 1 - 2 * i
export const islands = [
  { x: bases[0], r: 6 },
  { x: 0, r: 5 },
  { x: bases[1], r: 6 },
]
export function facilities(i) {
  const x = bases[i],
    d = side(i)
  return {
    core: { x, z: 0 },
    spawn: { x: x + 2 * d, z: 0 },
    sort: { x: x + 4.75 * d, z: -2.65 * d },
    shop: { x: x + 4.75 * d, z: 2.65 * d },
  }
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const key = (x, z) => Math.round(x) + ',' + Math.round(z)
export function land(x, z) {
  return islands.some((a) => {
    const dx = Math.abs(Math.round(x) - a.x),
      dz = Math.abs(Math.round(z))
    return Math.max(dx, dz) <= a.r && dx + dz <= a.r * 2 - 3
  })
}
export function ground(g, x, z) {
  return land(x, z) ? 'land' : g.tiles[key(x, z)]
}
export function direction(yaw) {
  return { x: Math.cos(yaw), z: Math.sin(yaw) }
}
export function preview(g, p, move) {
  const dir = move || direction(p.yaw)
  const x = Math.round(p.x + dir.x),
    z = Math.round(p.z + dir.z)
  const valid =
    Math.abs(x) <= 30 &&
    Math.abs(z) <= 12 &&
    !ground(g, x, z) &&
    p.blocks[p.slot] > 0 &&
    [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ].some(([a, b]) => ground(g, x + a, z + b))
  return { x, z, valid }
}
