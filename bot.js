import { facilities, dist, ground } from './public/map.js'
import { waste } from './public/items.js'

// Same movement, costs, cooldowns and pickup radius as a human.
export function brain(g) {
  const [other, p] = g.players
  if (p.dead) return
  const home = facilities(1).spawn,
    enemy = facilities(0).core
  const visible = !other.dead && !other.invis
  const action = (act, n) => p.events.push({ act, n })
  const shopping = dist(p, home) < 0.25 && p.blocks[0] < 16 && (!ground(g, -10, 0) || !ground(g, 10, 0))
  if (shopping && g.time % 18 === 0) {
    if (p.bag.length) action('sort', waste[p.bag[0]][1])
    else if (p.coins >= 8) action('buy', 0)
  }
  const attack = p.cargo || g.loads[0] === 5
  if (p.cargo && dist(p, enemy) < 6.7) action('throw')
  let target = shopping ? p.x : attack ? enemy.x + 2 : 0
  if (!shopping && !attack && !g.giant && visible && other.cargo)
    target = Math.max(0, Math.min(other.x + 1, 18))
  if (!shopping && !attack && !g.giant && g.loads[0] < 5 && (!visible || !other.cargo)) target = 2.5
  if (!shopping && p.blocks[0] === 0 && !ground(g, Math.round(p.x) + Math.sign(target - p.x), 0))
    target = 18
  const dx = Math.abs(target - p.x) > 0.16 ? Math.sign(target - p.x) : 0
  const dz = Math.abs(p.z) > 0.06 ? -Math.sign(p.z) : 0
  const range = visible ? dist(p, other) : Infinity
  const aim = range < 12 && !shopping
  const yaw = aim
    ? Math.atan2(other.z - p.z, other.x - p.x) + 0.065 * Math.sin(g.time * 0.09)
    : dx > 0
      ? 0
      : Math.PI
  const pitch = aim ? Math.atan2(other.y - p.y - 0.25, range) : 0
  p.input = {
    yaw,
    pitch,
    f: dx * Math.cos(yaw) + dz * Math.sin(yaw),
    r: dz * Math.cos(yaw) - dx * Math.sin(yaw),
    bridge: true,
    fire: aim && g.time % 27 === 0,
  }
}
