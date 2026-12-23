import * as T from './three.module.js'
import { facilities, islands, land, preview, side } from './map.js'
import { waste } from './items.js'
const renderer = new T.WebGLRenderer({ antialias: true, canvas: document.querySelector('canvas') })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(76, 1, 0.035, 270)
scene.add(cam)
scene.fog = new T.FogExp2(0xb4efff, 0.012)
const sky = new T.Mesh(
  new T.SphereGeometry(215, 40, 30),
  new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec3 v;void main(){gl_FragColor=vec4(mix(vec3(.83,.98,1.),vec3(.12,.66,1.),smoothstep(-.06,.38,normalize(v).y)),1.);}',
  }),
)
scene.add(sky)
const sea = new T.Mesh(
  new T.PlaneGeometry(360, 360),
  new T.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t;
 void main(){
 vec2 q=v*vec2(1.7,3.);
 float a=sin(q.x+t+sin(q.y))+sin(q.y+sin(t+q.x)*.8)+sin(dot(q,vec2(.8,1.6))+t);
 float d=length(v-vec2(cameraPosition.x,-cameraPosition.z));
 vec3 c=mix(vec3(.03,.61,.8),vec3(.08,.87,.84),smoothstep(-3.,2.,a+sin(v.y*.7)));
 c=mix(c,vec3(.93,1.,1.),smoothstep(2.45,2.7,a)*(1.-smoothstep(15.,45.,d)));
 gl_FragColor=vec4(mix(c,vec3(.74,.94,.99),smoothstep(31.,125.,d)),1.);}`,
  }),
)
sea.rotation.x = -Math.PI / 2
sea.position.y = -1.38
scene.add(sea)
scene.add(new T.HemisphereLight(0xfffaff, 0x93bcff, 1.85))
const sun = new T.DirectionalLight(0xfff4d6, 2.1)
sun.position.set(-25, 45, 26)
scene.add(sun)
const blue = 0x1273ff,
  orange = 0xff6424,
  white = 0xf6fffe,
  ink = 0x123352,
  mint = 0x00d7af,
  lime = 0x98ed38,
  yellow = 0xffc52b
const colors = [blue, orange],
  blocks = [mint, 0xb07cff, yellow]
const cube = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(0.5, 1),
  drum = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  mats = new Map()
function group(parent, x = 0, y = 0, z = 0) {
  const a = new T.Group()
  parent.add(a)
  a.position.set(x, y, z)
  return a
}
function part(parent, color, x, y, z, w, h, d, geo = cube) {
  if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, flatShading: true }))
  const a = new T.Mesh(geo, mats.get(color))
  parent.add(a)
  a.position.set(x, y, z)
  a.scale.set(w, h, d)
  return a
}
function disc(o, c, x, y, z, w, h) {
  return part(o, c, x, y, z, w, h, w, drum)
}
function round(o, c, x, y, z, w, h = w, d = w) {
  return part(o, c, x, y, z, w, h, d, ball)
}
function glass(a, opacity) {
  a.material = a.material.clone()
  Object.assign(a.material, { transparent: true, opacity, depthWrite: false })
  return a
}
// Batch scenery by shape and colour, leaving moving parts separate.
function batch(o) {
  const batches = new Map()
  o.updateWorldMatrix(true, true)
  const inverse = o.matrixWorld.clone().invert()
  o.traverse((a) => {
    if (!a.isMesh) return
    const k = a.geometry.uuid + a.material.uuid
    if (!batches.has(k)) batches.set(k, [])
    batches.get(k).push(a)
  })
  o.clear()
  for (const list of batches.values()) {
    const a = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((m, i) => a.setMatrixAt(i, inverse.clone().multiply(m.matrixWorld)))
    o.add(a)
  }
}
const backdrop = group(scene),
  rotors = []
function palm(o, x, z, size) {
  const tree = group(o, x, 0, z)
  tree.scale.setScalar(size)
  for (let i = 0; i < 6; i++)
    disc(tree, i % 2 ? 0x9a592e : 0xbf7842, i * 0.09, i * 0.5, 0, 0.48 - i * 0.03, 0.57)
  for (let i = 0; i < 9; i++) {
    const arm = group(tree, 0.52, 2.8, 0)
    arm.rotation.y = i * 2.4
    const c = [0x009e59, 0x67d437, 0x00c568][i % 3]
    part(arm, c, 0.62, 0.27, 0, 1.45, 0.18, 0.65).rotation.z = 0.38
    part(arm, c, 1.64, 0.22, 0, 1.1, 0.14, 0.48).rotation.z = -0.54
  }
  round(tree, 0x9e5421, 0.76, 2.55, 0.25, 0.52)
}
for (let i = 0; i < 28; i++) {
  const a = i * 2.4,
    r = 53 + (i % 6) * 6,
    x = Math.cos(a) * r,
    z = Math.sin(a) * r
  const cliff = group(backdrop, x, -3, z)
  round(cliff, 0x48798a, 0, 0, 0, 16, 8 + (i % 7), 13)
  round(cliff, 0x32bd7b, 0, 2, 0, 15, 6 + (i % 7), 12)
  for (let n = 0; n < 5; n++)
    round(backdrop, white, x + n * 4, 10 + (i % 5) * 4 + Math.sin(n) * 2, z, 9 + n, 5 + (n % 3) * 2, 9)
  if (i % 3 === 0) {
    disc(cliff, white, 0, 11, 0, 0.76, 18)
    const rotor = group(scene, x, 17, z)
    rotor.rotation.y = Math.atan2(-x, -z)
    round(rotor, ink, 0, 0, 0, 1.6)
    for (let n = 0; n < 3; n++) {
      const blade = group(rotor)
      blade.rotation.z = n * 2.094
      part(blade, white, 0, 4, 0.45, 0.8, 8, 0.3)
    }
    rotors.push(rotor)
  }
}
for (let i = 0; i < 23; i++) {
  const a = i * 2.4,
    r = 16 + (i % 4) * 4,
    x = r * Math.cos(a),
    z = r * Math.sin(a)
  if (Math.abs(z) < 8) continue
  disc(backdrop, orange, x, -1.17, z, 0.85, 0.45)
  disc(backdrop, white, x, -0.88, z, 0.58, 0.19)
  disc(backdrop, orange, x, -0.64, z, 0.41, 0.34)
}
batch(backdrop)
function robot(o, c) {
  const body = group(o)
  round(body, white, 0, 0.87, 0, 0.99, 0.99, 0.79)
  disc(body, c, 0, 0.72, 0, 0.925, 0.2)
  round(body, ink, 0, 0.96, 0.345, 0.45, 0.45, 0.15)
  round(body, mint, 0, 0.96, 0.415, 0.26, 0.26, 0.08)
  const head = group(body, 0, 1.53, 0)
  round(head, white, 0, 0, 0, 1.4, 1.02, 1.02)
  round(head, ink, 0, 0.005, 0.24, 1.22, 0.77, 0.73)
  for (const s of [-1, 1]) {
    round(head, 0x31fff0, s * 0.218, 0.025, 0.58, 0.119, 0.26, 0.08)
    round(head, c, s * 0.64, 0, 0, 0.25, 0.5, 0.52)
    round(body, ink, 0.26 * s, 0.32, 0, 0.28, 0.52, 0.33)
    round(body, c, s * 0.26, 0.16, 0.08, 0.44, 0.32, 0.6)
  }
  for (const s of [-1, 1])
    round(head, s === 1 ? lime : 0x00c577, s * 0.16, 0.64, 0, 0.53, 0.21, 0.26).rotation.z = s * 0.71
  const arms = [-1, 1].map((s) => {
    const a = group(body, 0.55 * s, 1, 0)
    round(a, c, 0, -0.17, 0, 0.33, 0.62, 0.37)
    round(a, white, 0, -0.47, 0.04, 0.39, 0.43, 0.43)
    a.rotation.z = s * 0.3
    return a
  })
  return { body, head, arms }
}
function sack(o) {
  const a = group(o)
  round(a, 0x493973, 0, 0, 0, 1.36, 1.44, 1.33)
  disc(a, yellow, 0, 0.57, 0, 0.47, 0.14)
  round(a, ink, 0, 0.76, 0, 0.67, 0.34, 0.5)
  for (const s of [-1, 1]) {
    part(a, yellow, s * 0.63, 0, 0, 0.08, 0.44, 0.12)
    part(a, yellow, s * 0.625, -0.33, 0, 0.08, 0.12, 0.12)
  }
  return a
}
const arena = group(scene),
  cores = [],
  bots = [],
  queues = [],
  rings = []
let center
for (const { x, r } of islands) {
  const base = group(arena, x),
    i = x > 0 ? 1 : 0,
    c = x ? colors[i] : mint
  for (let dx = -r; dx <= r; dx++) {
    let z = r
    while (!land(x + dx, z)) z--
    part(base, ink, dx, -0.84, 0, 1, 1.34, z * 2 + 1)
    part(base, c, dx, -0.41, 0, 1, 0.24, z * 2 + 1.04)
    part(base, x ? 0xaabfcd : 0x62af4d, dx, -0.145, 0, 1, 0.27, z * 2 + 1)
    for (let j = -z; j <= z; j++) {
      const path = Math.abs(j) <= 1
      part(
        base,
        path && dx % 3 === 0 && j !== 0 ? c : x || path ? white : (dx + j) % 2 ? 0x93da49 : 0x80cf48,
        dx,
        -0.045,
        j,
        0.98,
        0.09,
        0.98,
      )
    }
  }
  for (const s of [-1, 1]) {
    palm(base, x ? -3 * side(i) : s > 0 ? -3 : 2, s * (r - 1), x ? 1.14 : s > 0 ? 0.64 : 1.22)
    for (let n = 0; n < 5; n++)
      round(
        base,
        n % 2 ? lime : 0x19b569,
        (x ? -3 * side(i) : s > 0 ? -3 : 2) + Math.cos(n),
        0.15,
        s * (r - 1) + Math.sin(n) * 0.62,
        0.92,
        0.95,
        0.97,
      )
  }
  disc(base, ink, 0, 0.04, 0, 3, 0.08)
  disc(base, x ? c : yellow, 0, 0.11, 0, 2.7, 0.12)
  disc(base, ink, 0, 0.2, 0, 2.23, 0.11)
  if (!x) {
    batch(base)
    center = base
    continue
  }
  const f = facilities(i)
  const mast = group(base, -4.7 * side(i), 0, -2.6 * side(i))
  disc(mast, ink, 0, 3, 0, 0.14, 6)
  round(mast, yellow, 0, 6, 0, 0.27)
  part(mast, c, 0, 5, side(i), 0.08, 1.6, 2)
  part(mast, white, 0, 5, side(i), 0.1, 0.72, 0.72, i ? ball : cube).rotation.x = 0.78
  batch(base)
  const a = group(arena, x)
  glass(disc(a, 0x6feeff, 0, 1.38, 0, 1.87, 2.35), 0.32)
  for (let n = 0; n < 3; n++) disc(a, n === 1 ? white : ink, 0, 2.46 + n * 0.12, 0, 2.16, 0.13)
  const rotor = group(a, 0, 1.44, 0)
  part(rotor, c, 0, 0, 0, 0.9, 0.9, 0.9).rotation.z = 0.785
  cores.push(rotor)
  const lights = []
  for (let n = 0; n < 5; n++) lights.push(disc(a, mint, 0, 0.5 + n * 0.39, 0, 1.93, 0.07))
  rings.push(lights)
  const shop = group(arena, f.shop.x, 0, f.shop.z)
  disc(shop, c, 0, 0.08, 0, 2, 0.17)
  const bot = robot(shop, yellow)
  bot.body.rotation.y = i ? -0.7 : -2.4
  bots.push(bot)
  const sort = group(arena, f.sort.x, 0, f.sort.z)
  sort.rotation.y = i ? 0.7 : -0.7
  part(sort, ink, 0, 0.49, 0, 2.44, 0.98, 1.2)
  for (let n = 0; n < 4; n++) {
    part(sort, [blue, yellow, mint, orange][n], (n - 1.5) * 0.59, 0.57, 0, 0.53, 0.8, 1.28)
    part(sort, ink, (n - 1.5) * 0.59, 0.76, 0, 0.34, 0.15, 1.3)
  }
  queues.push(group(sort, 0, 1.32, 0))
}
const hero = group(scene),
  mascot = robot(hero, orange)
mascot.body.scale.setScalar(3.15)
mascot.body.rotation.y = -0.45
disc(hero, white, 0, 0.08, 0, 4, 0.28)
const foe = robot(arena, ink),
  trash = sack(arena),
  tileLayer = group(arena),
  shotLayer = group(arena)
const ghost = glass(part(arena, mint, 0, -0.14, 0, 1, 0.27, 1), 0.52)
const gun = group(cam, 0.36, -0.335, -0.6)
gun.scale.setScalar(0.74)
part(gun, ink, 0, -0.07, 0.04, 0.13, 0.32, 0.13).rotation.x = -0.28
round(gun, white, 0, 0, 0, 0.29, 0.26, 0.68)
const barrel = disc(gun, blue, 0, 0, -0.26, 0.19, 0.21)
barrel.rotation.x = 1.57
barrel.material = barrel.material.clone()
disc(gun, ink, 0, 0.098, 0.04, 0.18, 0.078)
round(gun, mint, 0, 0.17, 0.04, 0.18, 0.22, 0.26)
part(gun, yellow, 0, 0.11, -0.19, 0.035, 0.055, 0.055)
const view = new T.Vector3()
export function project(a, y) {
  const v = view.set(a.x, y, a.z).project(cam)
  return v.z > 1 || v.z < 0 || Math.abs(v.x) > 0.97 ? null : [50 + v.x * 50, 50 - v.y * 50]
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()
export function reset() {
  tileLayer.clear()
  shotLayer.clear()
}
function pickups(g, i) {
  const queue = queues[i],
    ids = g.piles[i],
    signature = ids.join(',')
  if (queue.name === signature) return
  queue.clear()
  queue.name = signature
  ids.forEach((id, n) => {
    const type = waste[id][1],
      x = (n % 3) * 0.62 - 0.62,
      z = n > 2 ? 0.28 : -0.28
    if (type === 2) part(queue, white, x, 0, z, 0.52, 0.33, 0.38)
    else {
      disc(queue, [blue, orange, white, mint][type], x, 0, z, 0.3, 0.54)
      disc(queue, white, x, 0.06, z, 0.32, 0.12)
      if (type !== 1) disc(queue, ink, x, 0.32, z, 0.17, 0.14)
    }
  })
}
export function draw(g, id, yaw, pitch, building) {
  const t = performance.now() / 1000
  sky.position.copy(cam.position)
  sea.material.uniforms.t.value = t
  rotors.forEach((a) => (a.rotation.z = t * 0.46))
  hero.visible = !g
  gun.visible = !!g
  for (const o of arena.children) if (o !== center) o.visible = !!g
  if (!g) {
    cam.fov = 43
    cam.updateProjectionMatrix()
    cam.position.set(-3, 6.6, 14.8)
    cam.lookAt(-4.6, 3.2, 0)
    mascot.head.rotation.y = 0.2 + Math.sin(t) * 0.08
    mascot.arms[1].rotation.z = 2.27 + Math.sin(t * 4) * 0.27
    mascot.body.position.y = 0.32 + 0.08 * Math.sin(t * 2)
    trash.visible = false
    foe.body.visible = false
    ghost.visible = false
  } else {
    const p = g.players[id],
      enemy = g.players[1 - id]
    cam.fov = 78
    cam.updateProjectionMatrix()
    const target = view.set(p.x, Math.max(0.23, p.y + 1.6), p.z)
    if (cam.position.distanceTo(target) > 2) cam.position.copy(target)
    else cam.position.lerp(target, 0.54)
    cam.rotation.set(pitch, -Math.PI / 2 - yaw, 0, 'YXZ')
    barrel.material.color.set(p.gun === 5 ? 0x974aff : p.gun === 4 ? yellow : colors[id])
    gun.position.z = -0.61 + Math.max(0, p.shot - (p.gun === 5 ? 20 : 10)) * 0.012
    gun.visible = !p.dead
    foe.body.visible = !enemy.invis && !enemy.dead
    if (foe.body.visible) {
      foe.body.position.set(enemy.x, enemy.y, enemy.z)
      foe.body.rotation.y = Math.PI / 2 - enemy.yaw
      foe.arms[0].rotation.x = -1.35
      foe.head.children[0].material = mats.get(enemy.hit ? orange : white)
      for (const a of foe.arms) a.children[0].material = mats.get(colors[1 - id])
      foe.body.children[1].material = mats.get(colors[1 - id])
    }
    trash.visible = g.giant || p.cargo || (enemy.cargo && !enemy.invis)
    trash.position.set(
      p.cargo ? p.x : enemy.cargo ? enemy.x : 0,
      p.cargo ? p.y + 3 : enemy.cargo ? enemy.y + 3 : 1.15 + 0.12 * Math.sin(3 * t),
      p.cargo ? p.z : enemy.cargo ? enemy.z : 0,
    )
    trash.rotation.y = t
    for (const [k, type] of Object.entries(g.tiles)) {
      if (tileLayer.getObjectByName(k)) continue
      const [x, z] = k.split(',').map(Number)
      const tile = part(tileLayer, blocks[type - 1], x, -0.5, z, 0.986, 1, 0.986)
      tile.name = k
      part(tile, white, 0, 0.51, 0, 0.28, 0.02, 0.28).rotation.y = 0.785
    }
    const a = preview(g, p)
    ghost.visible = !!building && !land(a.x, a.z)
    ghost.position.set(a.x, -0.14, a.z)
    ghost.material.color.set(a.valid ? mint : 0xff4455)
    shotLayer.clear()
    for (const s of g.shots) {
      const m = s.bag
        ? sack(shotLayer)
        : round(shotLayer, colors[s.id], 0, 0, 0, s.gun === 5 ? 0.47 : 0.25)
      m.position.set(s.x, s.y, s.z)
    }
    for (let i = 0; i < 2; i++) {
      pickups(g, i)
      rings[i].forEach((r, n) => (r.material = mats.get(n < g.loads[i] ? orange : mint)))
      cores[i].rotation.y = g.loads[i] >= 5 ? 0 : t
    }
  }
  bots.forEach((a) => (a.head.rotation.y = Math.sin(t) * 0.28))
  renderer.render(scene, cam)
}
