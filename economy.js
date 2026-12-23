import { facilities, dist } from './public/map.js'
import { questions, stock, waste, bins } from './public/items.js'
import { randomInt } from 'node:crypto'

export function notice(p, msg) {
  p.note = msg
  p.noteTime = 66
}
export function collect(g, p) {
  const a = facilities(p.id).sort
  if (dist(p, a) <= 4.2 && p.y < 2) {
    const queue = g.piles[p.id]
    while (queue.length && p.bag.length < 8) p.bag.push(queue.shift())
  }
}
export function transact(p, act, n) {
  if (!Number.isInteger(n) || n < 0) return
  const a = facilities(p.id)
  if (act === 'sort' && dist(p, a.sort) <= 4.2 && p.bag.length && bins[n]) {
    const [, type, hint] = waste[p.bag[0]]
    if (type !== n) return notice(p, hint + ' → ' + bins[type])
    p.bag.shift()
    p.coins += 4
    p.sorted++
    return notice(p, '정답! +4 P')
  }
  if (dist(p, a.shop) > 4.2) return
  if (act === 'answer' && p.quiz) {
    const { q, order } = p.quiz
    p.quiz = null
    if (order[n] !== 1) return notice(p, '정답은 ' + questions[q][1] + '! 다시 도전해요.')
    if (p.coins < 12 || p.jet) return
    p.coins -= 12
    p.jet = true
    return notice(p, '제트팩 획득! Q로 비행')
  }
  if (act !== 'buy' || !stock[n] || p.quiz) return
  const [name, , cost] = stock[n]
  if (p.coins < cost) return notice(p, '포인트가 부족해요.')
  if (p.owned.includes(n) || (n === 7 && p.jet)) return notice(p, '이미 가지고 있어요.')
  if (n === 7) {
    const q = randomInt(questions.length),
      order = [1, 2, 3]
    for (let i = 2; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    p.quiz = { q, order }
    return
  }
  p.coins -= cost
  if (n < 3) {
    p.blocks[n] += n === 0 ? 12 : 8
    p.slot = n
  } else if (n === 6) p.potions++
  else {
    p.owned.push(n)
    if (n > 3) p.gun = n
  }
  notice(p, name + ' 구매 완료')
}
