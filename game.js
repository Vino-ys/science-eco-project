import { facilities, dist, ground, preview, key, direction } from './public/map.js'
import { waste } from './public/items.js'
import { collect, transact, notice } from './economy.js'
import { brain } from './bot.js'

export const Hz = 30
const randomWaste = () => Math.floor(Math.random() * waste.length)
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
function spawn(id) {
  return {
    ...facilities(id).spawn,
    y: 0,
    yaw: id * Math.PI,
    pitch: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    dead: 0,
    hp: 100,
    shield: 60,
    flight: 0,
    invis: 0,
    cargo: false,
    quiz: null,
    hit: 0,
    shot: 0,
    build: 0,
  }
}
export function match(ai = false) {
  return {
    ai,
    time: 0,
    loads: [0, 0],
    tiles: {},
    shots: [],
    giant: false,
    next: Hz * 10,
    piles: [[], []],
    players: [0, 1].map((id) => ({
      id,
      ...spawn(id),
      bag: Array.from({ length: 4 }, randomWaste),
      blocks: [0, 0, 0],
      slot: 0,
      coins: 0,
      owned: [],
      gun: 0,
      jet: false,
      potions: 0,
      sorted: 0,
      kills: 0,
      note: '',
      noteTime: 0,
      input: {},
      events: [],
    })),
  }
}
export function receive(p, m) {
  if (m.act === 'move') {
    const num = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)
    p.input = {
      f: num(m.f),
      r: num(m.r),
      jump: !!m.jump,
      down: !!m.down,
      fire: !!m.fire,
      bridge: !!m.bridge,
      yaw: Number.isFinite(m.yaw) ? m.yaw % (2 * Math.PI) : p.yaw,
      pitch: num(m.pitch),
    }
  } else if (p.events.length < 8) p.events.push(m)
}
function action(g, p, { act, n }) {
  if (act === 'close') {
    p.quiz = null
    return
  }
  if (act === 'slot' && [0, 1, 2].includes(n)) p.slot = n
  if (act === 'gun' && (n === 0 || ([4, 5].includes(n) && p.owned.includes(n)))) p.gun = n
  if (act === 'fly' && p.jet && !p.flight) {
    p.jet = false
    p.flight = 5 * Hz
    p.vy = 0
  }
  if (act === 'hide' && p.potions && !p.invis) {
    p.potions--
    p.invis = 6 * Hz
  }
  if (act === 'throw' && p.cargo) {
    const target = facilities(1 - p.id).core
    if (dist(p, target) > 7) return notice(p, '상대 코어 7m 안으로 접근하세요.')
    p.invis = 0
    p.cargo = false
    g.shots.push({ id: p.id, x: p.x, z: p.z, y: p.y + 1.4, life: 15, bag: true })
  }
  transact(p, act, n)
}
function fire(g, p) {
  const { x, z } = direction(p.yaw),
    c = Math.cos(p.pitch)
  p.shot = p.gun === 5 ? 25 : 15
  p.invis = 0
  p.shield = 0
  g.shots.push({
    x: p.x,
    y: p.y + 1.45,
    z: p.z,
    dx: x * c,
    dy: Math.sin(p.pitch),
    dz: z * c,
    id: p.id,
    gun: p.gun,
    life: 17,
  })
}
function projectiles(g) {
  g.shots = g.shots.filter((s) => {
    const i = 1 - s.id,
      t = g.players[i]
    if (s.bag) {
      const core = facilities(i).core
      s.x += (core.x - s.x) / s.life
      s.z += (core.z - s.z) / s.life
      s.y += (1.6 - s.y) / s.life + (s.life - 8) * 0.065
      if (--s.life) return true
      g.loads[i] = Math.min(5, g.loads[i] + 1)
      for (const p of g.players)
        notice(
          p,
          (p.id === i ? '우리' : '상대') +
            ' 코어 ' +
            g.loads[i] +
            '/5' +
            (g.loads[i] === 5 ? ' · 부활 차단!' : ''),
        )
      return false
    }
    for (let j = 0; j < 3; j++) {
      s.x += s.dx * 0.31
      s.z += s.dz * 0.31
      s.y += s.dy * 0.31
      if (!t.dead && !t.shield && dist(t, s) < 0.58 && s.y > t.y - 0.12 && s.y < t.y + 2) {
        const rubber = ground(g, t.x, t.z) === 2 && t.y === 0
        const force = (s.gun === 5 ? 16 : 5) * (rubber ? 0.2 : 1)
        t.vx += s.dx * force
        t.vz += s.dz * force
        t.hp -= Math.round((s.gun === 4 ? 23 : s.gun === 5 ? 10 : 15) * (t.owned.includes(3) ? 0.7 : 1))
        t.hit = 9
        g.players[s.id].hitMark = 6
        return false
      }
    }
    return --s.life > 0 && s.y > 0
  })
}
// Slide around the lab equipment instead of putting the camera inside it.
function collide(p) {
  for (const id of [0, 1]) {
    const { core, sort, shop } = facilities(id)
    for (const [o, r, h] of [
      [core, 1.28, 2.75],
      [sort, 1.22, 1],
      [shop, 0.85, 2.18],
    ]) {
      const d = dist(p, o)
      if (d >= r || p.y >= h || p.y < 0) continue
      const a = Math.atan2(p.z - o.z, p.x - o.x)
      p.x = o.x + Math.cos(a) * r
      p.z = o.z + Math.sin(a) * r
    }
  }
}
function walk(g, p) {
  const { f = 0, r = 0, jump, down, bridge, fire: shoot, yaw, pitch } = p.input
  p.yaw = yaw ?? p.yaw
  p.pitch = pitch ?? p.pitch
  const d = direction(p.yaw),
    length = Math.max(1, Math.hypot(f, r))
  const dx = (d.x * f - d.z * r) / length,
    dz = (d.z * f + d.x * r) / length
  const move = f || r ? { x: dx, z: dz } : d
  const under = ground(g, p.x, p.z)
  if (bridge && !p.build && p.y >= 0) {
    const a = preview(g, p, move)
    if (a.valid) {
      g.tiles[key(a.x, a.z)] = p.slot + 1
      p.blocks[p.slot]--
      p.build = 3
    } else if (!p.blocks[p.slot] && !p.noteTime) notice(p, '블록 없음 · 기지에서 B로 구매')
  }
  if (shoot && !p.shot) fire(g, p)
  const speed = p.flight ? 7.5 : under === 3 ? 6.75 : 5
  const x = p.x + (dx * speed) / Hz,
    z = p.z + (dz * speed) / Hz
  // Keep a builder on the last tile when the stack runs out.
  if (!bridge || p.flight || p.y > 0 || !under || ground(g, x, z)) {
    p.x = x
    p.z = z
  }
  p.x += p.vx / Hz
  p.z += p.vz / Hz
  p.vx *= 0.8
  p.vz *= 0.8
  if (p.flight) {
    p.y = clamp(p.y + (jump ? 0.15 : down ? -0.15 : p.y < 1.8 ? 0.08 : 0), 0, 5)
  } else {
    if (jump && p.y === 0 && under) p.vy = 7.4
    p.vy -= 20 / Hz
    const floor = p.y >= 0 && ground(g, p.x, p.z)
    p.y += p.vy / Hz
    if (floor && p.y <= 0) {
      p.y = 0
      p.vy = 0
    }
  }
  collide(p)
  if (p.y < -2 || Math.abs(p.z) > 18 || Math.abs(p.x) > 34) p.hp = 0
  collect(g, p)
  if (g.giant && !p.cargo && p.y < 2.5 && Math.hypot(p.x, p.z) < 2.2 && g.loads[1 - p.id] < 5) {
    g.giant = false
    p.cargo = true
    notice(p, '거대 쓰레기 확보! 상대 기지로 이동')
  }
}
export function tick(g) {
  if (g.result) return
  g.time++
  if (g.time % 90 === 0) for (const q of g.piles) if (q.length < 6) q.push(randomWaste())
  if (!--g.next) {
    g.giant = true
    g.next = Hz * 15
  }
  if (g.ai) brain(g)
  for (const p of g.players) {
    for (const k of ['hit', 'hitMark', 'shot', 'build', 'invis', 'flight', 'shield', 'noteTime'])
      if (p[k]) p[k]--
    if (p.dead) {
      p.events = []
      if (!--p.dead) {
        Object.assign(p, spawn(p.id))
        p.input = {}
      }
      continue
    }
    for (const m of p.events) action(g, p, m)
    p.events = []
    walk(g, p)
  }
  projectiles(g)
  for (const p of g.players) {
    if (!p.dead && p.hp <= 0) {
      p.dead = 3 * Hz
      p.hp = 0
      p.cargo = false
      p.quiz = null
      p.invis = 0
      p.flight = 0
      g.players[1 - p.id].kills++
    }
  }
  const out = g.players.map((p) => p.dead > 0 && g.loads[p.id] >= 5)
  if (out.some(Boolean)) g.result = { winner: out[0] === out[1] ? -1 : out[0] ? 1 : 0 }
}
export function snapshot(g, id) {
  const { players, ...world } = g
  return {
    ...world,
    players: players.map((p) => {
      const { input, events, ...self } = p
      if (id === p.id) return self
      if (p.invis) return { id: p.id, invis: true, dead: 0 }
      const { x, y, z, yaw, hp, dead, hit, shield, cargo, gun } = p
      return { id: p.id, x, y, z, yaw, hp, dead, hit, shield, cargo, gun }
    }),
  }
}
