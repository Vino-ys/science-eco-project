import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomInt } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { WebSocketServer } from 'ws'
import { match, receive, tick, snapshot, Hz } from './game.js'

const paths = new Map(
  ['index.html', 'style.css', 'app.js', 'scene.js', 'map.js', 'items.js'].map((file) => [
    '/' + file,
    'public/' + file,
  ]),
)
for (const file of ['three.module.js', 'three.core.js'])
  paths.set('/' + file, 'node_modules/three/build/' + file)
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0],
    file = paths.get(path === '/' ? '/index.html' : path)
  if (!file) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL(file, import.meta.url))
    res.writeHead(200, {
      'Content-Type':
        { js: 'text/javascript', html: 'text/html', css: 'text/css' }[file.split('.').pop()] +
        '; charset=utf-8',
    })
    res.end(data)
  } catch {
    res.writeHead(500).end()
  }
})
const wss = new WebSocketServer({
  server,
  maxPayload: 1024,
  verifyClient: ({ req, origin }) => {
    try {
      return !origin || new URL(origin).host === req.headers.host
    } catch {
      return false
    }
  },
})
const rooms = new Map()
function send(ws, obj) {
  if (ws.readyState === 1 && ws.bufferedAmount < 64000) ws.send(JSON.stringify(obj))
}
function leave(ws) {
  const room = ws.room
  if (!room) return
  rooms.delete(room.code)
  for (const peer of room.peers) {
    peer.room = null
    if (peer !== ws) send(peer, { type: 'left' })
  }
}
function start(room, ai) {
  room.game = match(ai)
  room.ready = new Set()
  room.peers.forEach((peer, id) => send(peer, { type: 'start', id, state: snapshot(room.game, id) }))
}
function handle(ws, msg) {
  const room = ws.room
  if (msg.act === 'leave') return leave(ws)
  if (!room) {
    if (msg.act === 'join') {
      const r = rooms.get(msg.code)
      if (!r || r.game)
        return send(ws, {
          type: 'error',
          text: '코드를 확인해 주세요. 이미 시작한 방은 입장할 수 없어요.',
        })
      ws.room = r
      r.peers.push(ws)
      return start(r, false)
    }
    if (msg.act !== 'create' && msg.act !== 'ai') return
    let code
    do {
      code = String(randomInt(100000, 1000000))
    } while (rooms.has(code))
    ws.room = { peers: [ws], code }
    rooms.set(code, ws.room)
    if (msg.act === 'ai') start(ws.room, true)
    else send(ws, { type: 'code', code })
    return
  }
  const g = room.game
  if (!g) return
  if (g.result) {
    if (msg.act === 'again') {
      room.ready.add(ws)
      if (room.ready.size === room.peers.length) start(room, g.ai)
    }
    return
  }
  receive(g.players[room.peers.indexOf(ws)], msg)
}
wss.on('connection', (ws) => {
  ws.alive = true
  ws.on('pong', () => (ws.alive = true))
  ws.on('error', () => ws.terminate())
  ws.on('close', () => leave(ws))
  ws.on('message', (data) => {
    let msg
    try {
      msg = JSON.parse(data)
    } catch {
      return
    }
    if (typeof msg?.act === 'string') handle(ws, msg)
  })
})
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.game || room.game.result) continue
    tick(room.game)
    room.peers.forEach((ws, id) => send(ws, { type: 'frame', state: snapshot(room.game, id) }))
  }
}, 1000 / Hz)
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate()
      continue
    }
    ws.alive = false
    ws.ping()
  }
}, 15000)
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => {
  const port = server.address().port
  console.log('리사이클 워즈 http://localhost:' + port)
  if (!process.env.HOST || process.env.HOST === '0.0.0.0')
    for (const net of Object.values(networkInterfaces()).flat())
      if (net.family === 'IPv4' && !net.internal) console.log('LAN http://' + net.address + ':' + port)
})
