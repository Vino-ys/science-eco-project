import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { WebSocket } from 'ws'

test(
  'two peers join by code, share movement, reject a third and close the room',
  { timeout: 8000 },
  async (t) => {
    const server = spawn(process.execPath, ['server.js'], {
      env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
    })
    t.after(() => server.kill())
    const [out] = await once(server.stdout, 'data')
    const port = String(out).match(/localhost:(\d+)/)[1]
    const clients = await Promise.all(
      [0, 1, 2].map(async () => {
        const ws = new WebSocket('ws://127.0.0.1:' + port)
        t.after(() => ws.terminate())
        await once(ws, 'open')
        return ws
      }),
    )
    const [a, b, c] = clients
    function wait(ws, type, ok = () => true) {
      return new Promise((resolve) => {
        function listen(buf) {
          const m = JSON.parse(buf)
          if (m.type === type && ok(m)) {
            ws.off('message', listen)
            resolve(m)
          }
        }
        ws.on('message', listen)
      })
    }
    const codeReady = wait(a, 'code')
    a.send(JSON.stringify({ act: 'create' }))
    const { code } = await codeReady
    assert.match(code, /^\d{6}$/)
    const start = Promise.all([wait(a, 'start'), wait(b, 'start')])
    b.send(JSON.stringify({ act: 'join', code }))
    assert.deepEqual(
      (await start).map((x) => x.id),
      [0, 1],
    )
    const full = wait(c, 'error')
    c.send(JSON.stringify({ act: 'join', code }))
    await full
    const moved = wait(a, 'frame', (m) => m.state.players[1].x < 17)
    b.send(JSON.stringify({ act: 'move', yaw: Math.PI, f: 1 }))
    await moved
    const left = wait(a, 'left')
    b.close()
    await left
    const gone = wait(c, 'error')
    c.send(JSON.stringify({ act: 'join', code }))
    await gone
  },
)
