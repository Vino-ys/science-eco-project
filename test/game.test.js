import test from 'node:test'
import assert from 'node:assert/strict'
import { match, tick, receive, snapshot, Hz } from '../game.js'
import { waste } from '../public/items.js'
const advance = (g, n) => {
  for (let i = 0; i < n; i++) tick(g)
}
function act(g, act, n) {
  receive(g.players[0], { act, n })
  tick(g)
}
test('wrong bin retains item, right bin pays once, distant orders rejected', () => {
  const g = match(),
    p = g.players[0]
  const type = waste[p.bag[0]][1]
  act(g, 'sort', (type + 1) % 4)
  assert.equal(p.bag.length, 4)
  assert.equal(p.coins, 0)
  act(g, 'sort', type)
  assert.equal(p.bag.length, 3)
  assert.equal(p.coins, 4)
  p.coins = 8
  p.x = 0
  act(g, 'buy', 0)
  assert.equal(p.blocks[0], 0)
  advance(g, 90)
  assert.equal(g.piles[0].length, 1)
})
test('jetpack requires correct answer and lasts 5 seconds', () => {
  const g = match(),
    p = g.players[0]
  p.coins = 12
  act(g, 'buy', 7)
  act(g, 'answer', p.quiz.order.indexOf(2))
  assert.equal(p.jet, false)
  assert.equal(p.coins, 12)
  act(g, 'buy', 7)
  act(g, 'answer', p.quiz.order.indexOf(1))
  assert.equal(p.jet, true)
  assert.equal(p.coins, 0)
  act(g, 'fly')
  advance(g, 149)
  assert.equal(p.flight, 1)
  assert.ok(p.y > 1)
  tick(g)
  assert.equal(p.flight, 0)
})
test('invisibility hides coordinates, ends on firing, armor reduces damage', () => {
  const g = match(),
    [a, b] = g.players
  a.coins = 32
  act(g, 'buy', 6)
  act(g, 'buy', 3)
  act(g, 'hide')
  assert.equal(snapshot(g, 1).players[0].x, undefined)
  receive(a, { act: 'move', fire: true })
  tick(g)
  assert.equal(a.invis, 0)
  a.input = {}
  b.x = -14
  b.shield = a.shield = 0
  b.input = { fire: true }
  advance(g, 6)
  assert.equal(a.hp, 89)
})
test('a stack builds across a gap, falling respawns', () => {
  const g = match(),
    p = g.players[0]
  p.coins = 8
  act(g, 'buy', 0)
  receive(p, { act: 'move', f: 1, bridge: true })
  advance(g, 108)
  assert.ok(Math.abs(p.x) < 0.01)
  assert.equal(p.blocks[0], 4)
  p.input = {}
  p.x = 10
  advance(g, 15)
  assert.ok(p.dead > 0)
  advance(g, 90)
  assert.equal(p.hp, 100)
  assert.equal(p.x, -18)
})
test('five throws disable only the opponent respawn, then final knockout', () => {
  const g = match(),
    [a, b] = g.players
  a.x = 0
  advance(g, 300)
  assert.ok(a.cargo)
  act(g, 'throw')
  assert.ok(a.cargo)
  for (let n = 1; n <= 5; n++) {
    a.x = 14
    act(g, 'throw')
    advance(g, 14)
    assert.equal(g.loads[1], n)
    assert.equal(g.loads[0], 0)
    assert.ok(!g.result)
    if (n < 5) {
      b.hp = 0
      tick(g)
      a.x = 0
      advance(g, 450)
      assert.equal(b.hp, 100)
      assert.ok(a.cargo)
    }
  }
  b.hp = 0
  tick(g)
  assert.equal(g.result.winner, 0)
})
test('AI completes the full objective against an idle player', () => {
  const g = match(true)
  advance(g, Hz * 165)
  assert.equal(g.result?.winner, 1)
  assert.equal(g.loads[0], 5)
})
