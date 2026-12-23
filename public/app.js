import { draw, reset, project } from './scene.js'
import { bins, stock, waste, questions } from './items.js'
import { facilities, dist, preview } from './map.js'

const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  panel = $('#panel')
let socket,
  state,
  id = 0,
  mode = '',
  yaw = 0,
  pitch = 0,
  sensitivity = 2,
  locked = false,
  drag = false
const held = new Set(),
  me = () => state?.players[id]
function send(act, n, data) {
  if (socket?.readyState === 1) socket.send(JSON.stringify({ act, n, ...data }))
}
function move() {
  if (!state) return
  const key = (k) => (!mode && held.has(k) ? 1 : 0)
  send('move', 0, {
    yaw,
    pitch,
    f: key('KeyW') - key('KeyS'),
    r: key('KeyD') - key('KeyA'),
    jump: key('Space'),
    down: key('ShiftLeft'),
    bridge: key('right'),
    fire: key('left'),
  })
}
setInterval(move, 40)
function stop() {
  held.clear()
  drag = false
  move()
}
function lock() {
  canvas.requestPointerLock?.()?.catch(() => {})
}
function hide() {
  mode = ''
  $('#overlay').hidden = true
  panel.innerHTML = ''
}
function close() {
  if (mode === 'wait') send('leave')
  if (mode === 'shop') send('close')
  hide()
  if (state) lock()
}
function show(type, html, wide = false, fixed = false) {
  mode = type
  stop()
  if (document.pointerLockElement) document.exitPointerLock()
  $('#overlay').hidden = false
  panel.className = wide ? 'wide' : ''
  panel.innerHTML = (fixed ? '' : '<button class="close" data-do="close">×</button>') + html
}
function lobby() {
  state = null
  hide()
  stop()
  document.exitPointerLock?.()
  $('#lobby').hidden = false
  $('#hud').hidden = true
  reset()
}
function error(text) {
  show('error', '<h2>알림</h2><p>' + text + '</p>')
}
function friends() {
  show(
    'friends',
    '<h2>친구와 대전</h2><p>같은 게임 서버에 접속한 친구와 함께 플레이해요.</p><button class="big" data-do="create">초대 코드 만들기</button><h3>코드로 참가</h3><div class="row"><input id="code" inputmode="numeric" maxlength="6" placeholder="000000"><button class="primary" data-do="join">입장</button></div><div id="feedback"></div>',
  )
}
function connect() {
  socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host)
  socket.onopen = () => {
    $('#status').textContent = '서버 연결됨'
    $('#status').className = 'on'
  }
  socket.onclose = () => {
    $('#status').textContent = '재연결 중'
    $('#status').className = ''
    if (state || mode === 'wait') {
      lobby()
      error('서버 연결이 끊겼어요. 다시 접속 중입니다.')
    }
    setTimeout(connect, 1600)
  }
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.type === 'code')
      show(
        'wait',
        '<h2>친구 초대</h2><p>친구에게 아래 코드를 알려 주세요.</p><div class="code">' +
          m.code +
          '</div><p>친구가 입장하면 바로 시작해요.</p><button class="big" data-do="close">대기 취소</button>',
      )
    if (m.type === 'left') {
      lobby()
      error('상대가 방을 나갔습니다.')
    }
    if (m.type === 'error') error(m.text)
    if (m.type === 'start') {
      hide()
      reset()
      id = m.id
      state = m.state
      yaw = me().yaw
      pitch = 0
      stop()
      $('#hud').hidden = false
      $('#lobby').hidden = true
    }
    if (m.type === 'frame' && state) {
      const prev = me()
      state = m.state
      const p = me()
      if (p.dead && !prev.dead) {
        hide()
        stop()
      }
      if (!p.dead && prev.dead) {
        yaw = p.yaw
        pitch = 0
      }
      if (state.result) {
        const title =
          state.result.winner === -1 ? '무승부' : state.result.winner === id ? '승리!' : '패배'
        show(
          'end',
          '<h2>' +
            title +
            '</h2><p>분리배출 ' +
            p.sorted +
            '개 · 상대 코어 ' +
            state.loads[1 - id] +
            '/5 · 상대 탈락 ' +
            p.kills +
            '회</p><div class="row"><button class="primary" data-do="again">다시 대전</button><button data-do="leave">로비</button></div>',
          false,
          true,
        )
      } else if (mode === 'shop' || mode === 'sort') {
        if (dist(p, facilities(id)[mode]) > 4.2) {
          send('close')
          hide()
        } else if (
          JSON.stringify(prev.quiz) !== JSON.stringify(p.quiz) ||
          prev.coins !== p.coins ||
          prev.bag.length !== p.bag.length
        )
          market(mode)
        if ($('#feedback')) $('#feedback').textContent = p.noteTime ? p.note : ''
      }
    }
  }
}
function guide() {
  show(
    'help',
    '<h2>경기 방법</h2><p>① 기지에서 <b>E</b>로 쓰레기를 분류해 4 P씩 모으세요. <b>B</b>로 로봇 상점에서 재생 블록 두 묶음을 사세요.</p><p>② 중앙을 보고 <b>우클릭을 누른 채 W</b>로 다리를 놓으세요. 중앙의 거대 쓰레기는 가까이 가면 획득해요.</p><p>③ 상대 코어 7m 안에서 <b>R</b>로 투척하세요. 5개를 넣은 뒤 상대를 탈락시키면 승리해요.</p><p>마우스 시점 · WASD 이동 · Space 점프 · 좌클릭 물총 · 1~3 블록 · 4~6 무기 · G 투명 · Q 비행 (Space 상승 / Shift 하강)</p><p>마우스 잠금이 안 되면 드래그로 시점을 돌릴 수 있어요. 메뉴에서도 경기는 계속됩니다.</p><label>감도 <input type="range" min="1" max="5" value="' +
      sensitivity +
      '"></label><button class="big" data-do="close">' +
      (state ? '경기 계속' : '확인') +
      '</button>' +
      (state ? '<button data-do="leave">경기 나가기</button>' : ''),
    true,
  )
  $('input').oninput = (e) => (sensitivity = Number(e.target.value))
}
function market(type) {
  const p = me(),
    q = p.quiz
  if (dist(p, facilities(id)[type]) > 4.2) return
  let html =
    '<h2><span style="margin-right:14px">' +
    p.coins +
    ' P</span>' +
    (type === 'sort' ? '분리배출' : q ? '과학 퀴즈' : '모아의 상점') +
    '</h2>'
  if (type === 'sort') {
    html += '<p>게임 속 네 가지 재질 중 하나를 골라 주세요.</p>'
    if (p.bag.length)
      html +=
        '<h3>' +
        waste[p.bag[0]][0] +
        '　·　가방 ' +
        p.bag.length +
        '/8</h3><div class="grid">' +
        bins
          .map((b, n) => '<button data-do="sort" data-n="' + n + '">' + (n + 1) + '　' + b + '</button>')
          .join('') +
        '</div>'
    else html += '<p>분류 완료! 3초마다 새 쓰레기가 도착해요.</p>'
    if (dist(p, facilities(id).shop) <= 4.2)
      html += '<button class="big" data-do="shop">B　상점 열기</button>'
  } else if (q) {
    html +=
      '<p>정답을 맞히면 12 P로 제트팩을 구매해요.</p><h3>' +
      questions[q.q][0] +
      '</h3>' +
      q.order
        .map(
          (a, n) =>
            '<button class="big" data-do="answer" data-n="' + n + '">' + questions[q.q][a] + '</button>',
        )
        .join('')
  } else {
    html +=
      '<div class="grid">' +
      stock
        .map(([name, desc, cost], n) => {
          const owned = p.owned.includes(n) || (n === 7 && p.jet)
          return (
            '<button data-do="buy" data-n="' +
            n +
            '" ' +
            (owned || p.coins < cost ? 'disabled' : '') +
            '><b>' +
            (owned ? '보유' : cost + ' P') +
            '</b>' +
            name +
            '<span>' +
            desc +
            '</span></button>'
          )
        })
        .join('') +
      '</div><button class="primary" data-do="close">경기 계속</button>'
  }
  show(type, html + '<div id="feedback"></div>', type === 'shop')
}
panel.onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const a = b.dataset.do
  if (a === 'close') close()
  else if (a === 'leave') {
    send('leave')
    lobby()
  } else if (a === 'shop') market('shop')
  else if (a === 'join') send('join', 0, { code: $('#code').value.trim() })
  else if (a === 'again') {
    send(a)
    b.textContent = '재대결 대기 중'
    b.disabled = true
  } else send(a, Number(b.dataset.n))
}
$('#ai').onclick = () => {
  if (socket.readyState !== 1) return error('서버 연결 중입니다. 잠시 뒤 다시 시도해 주세요.')
  send('ai')
  lock()
}
$('#guide').onclick = guide
$('#friends').onclick = friends
document.onpointerlockchange = () => {
  locked = !!document.pointerLockElement
  if (!locked && state && !mode && !me().dead) guide()
}
document.oncontextmenu = (e) => e.preventDefault()
window.onblur = stop
document.onmousemove = (e) => {
  if (!state || mode || (!locked && !drag)) return
  yaw += e.movementX * sensitivity * 0.0012
  pitch = Math.min(1, Math.max(-1, pitch - e.movementY * sensitivity * 0.0012))
}
canvas.onmousedown = (e) => {
  if (!state || mode) return
  drag = true
  if (!locked) lock()
  held.add(e.button === 2 ? 'right' : 'left')
  move()
}
document.onmouseup = (e) => {
  drag = false
  held.delete(e.button === 2 ? 'right' : 'left')
  move()
}
document.onkeyup = (e) => {
  held.delete(e.code)
  move()
}
document.onkeydown = (e) => {
  if (e.repeat) return
  const k = e.code,
    n = Number(e.key)
  if (mode === 'friends' && k === 'Enter') return $('[data-do="join"]').click()
  if (k === 'Escape' && mode && mode !== 'end') return close()
  if (!state || state.result || me().dead) return
  if (mode === 'sort' && n >= 1 && n <= 4) return send('sort', n - 1)
  if (mode === 'sort' && k === 'KeyB') return market('shop')
  if ((mode === 'sort' && k === 'KeyE') || (mode === 'shop' && k === 'KeyB')) return close()
  if (mode) return
  if (k === 'KeyH' || (k === 'Escape' && !locked)) return guide()
  if (k === 'KeyE') return market('sort')
  if (k === 'KeyB') return market('shop')
  if (n >= 1 && n <= 3) send('slot', n - 1)
  if (n >= 4 && n <= 6) send('gun', [0, 4, 5][n - 4])
  if (k === 'KeyR') send('throw')
  if (k === 'KeyQ') send('fly')
  if (k === 'KeyG') send('hide')
  held.add(k)
  move()
}
function html(s, value) {
  const a = $(s)
  if (a._last !== value) {
    a.innerHTML = value
    a._last = value
  }
}
function hud() {
  const g = state,
    p = me(),
    e = g.players[1 - id],
    a = facilities(id),
    target = facilities(1 - id).core,
    range = Math.ceil(dist(p, target))
  const secs = Math.floor(g.time / 30)
  const team = (i) =>
    '<b>' +
    (i ? '● 오렌지' : '▲ 블루') +
    (id === i ? ' (나) ' : ' ') +
    (g.loads[i] === 5 ? '부활 불가' : g.loads[i] + '/5') +
    '</b>'
  html(
    '#top',
    team(0) +
      '<i>' +
      Math.floor(secs / 60) +
      ':' +
      String(secs % 60).padStart(2, '0') +
      '</i>' +
      team(1),
  )
  const near = dist(p, a.sort) <= 4.2
  const task =
    g.loads[1 - id] === 5
      ? '상대를 탈락시키세요!'
      : p.cargo
        ? range <= 7
          ? 'R　지금 투척!'
          : '상대 코어까지 ' + range + 'm · 7m 안에서 R'
        : near && !p.blocks.some(Boolean)
          ? p.coins >= 8
            ? 'B　상점에서 블록 구매'
            : 'E　쓰레기를 분류하세요'
          : near
            ? '우클릭 + W　중앙 섬까지 건설'
            : g.giant
              ? '중앙 섬에서 거대 쓰레기 획득'
              : '중앙 섬 · 거대 쓰레기 생성까지 ' + Math.ceil(g.next / 30) + '초'
  html('#task', task)
  html(
    '#life',
    '♥ ' +
      p.hp +
      ' / 100 ' +
      (p.owned.includes(3) ? ' · 조끼' : '') +
      '<div><i style="width:' +
      p.hp +
      '%"></i></div>',
  )
  html('#info', p.coins + ' P　가방 ' + p.bag.length + '/8')
  const slots = p.blocks.map((b, n) => n + 1 + ' ' + ['재생', '고무', '터빈'][n] + ' ' + b)
  slots.push(
    ['4 물총', '', '', '', '5 고압', '6 파동'][p.gun],
    'Q ' + (p.flight ? Math.ceil(p.flight / 30) + '초' : '비행 ' + Number(p.jet)),
    'G ' + (p.invis ? Math.ceil(p.invis / 30) + '초' : '투명 ' + p.potions),
  )
  html(
    '#hotbar',
    slots.map((v, n) => '<span class="' + (n === p.slot ? 'on' : '') + '">' + v + '</span>').join(''),
  )
  html(
    '#message',
    p.dead
      ? '부활까지 ' + Math.ceil(p.dead / 30) + '초'
      : p.noteTime
        ? p.note
        : !locked
          ? '클릭해서 마우스 잠금'
          : '',
  )
  $('#blood').hidden = !p.hit
  html('#cross', p.hitMark ? '×' : held.has('right') ? (preview(g, p).valid ? '✓' : '·') : '+')
  const labels = [],
    placed = []
  function label(pt, y, text) {
    const pos = project(pt, y)
    if (!pos) return
    for (
      let n = 0;
      n < 4 &&
      placed.some(
        ([x, y]) =>
          Math.abs(x - pos[0]) * innerWidth < 14200 && Math.abs(y - pos[1]) * innerHeight < 3400,
      );
      n++
    )
      pos[1] -= 3500 / innerHeight
    placed.push(pos)
    if (pos[1] > 14 && pos[1] < 88)
      labels.push('<span style="left:' + pos[0] + '%;top:' + pos[1] + '%">' + text + '</span>')
  }
  if (dist(p, a.spawn) < 10) {
    label(a.sort, 1.95, 'E　분리배출')
    label(a.shop, 2.56, 'B　상점')
  }
  if (range < 23 || p.cargo) label(target, 3.65, '상대 코어 · ' + range + 'm')
  if (!e.dead && !e.invis && dist(p, e) < 15) label(e, e.y + 2.5, (g.ai ? 'AI' : '상대') + ' ♥ ' + e.hp)
  if (!p.cargo && g.loads[1 - id] < 5 && dist(p, target) > 16 && Math.hypot(p.x, p.z) > 3)
    label({ x: 0, z: 0 }, 2.3, g.giant ? '◆ 거대 쓰레기' : '중앙 섬')
  html('#labels', labels.join(''))
}
function animate() {
  draw(state, id, yaw, pitch, held.has('right'))
  if (state) hud()
  requestAnimationFrame(animate)
}
connect()
animate()
