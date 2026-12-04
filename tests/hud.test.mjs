import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { move, newHand } from '../src/coach.ts'
import { nativeHud } from '../src/hud.ts'
import { tableView } from '../src/presentation.ts'
import { opening } from '../src/blackjack.ts'

test('a slow startup image never blocks a swipe, and four swipes send four native digits', async t => {
  let pages = 0, images = 0, finishArt
  const writes = []
  const hud = nativeHud({
    async page() { pages++; return true },
    async text(key, value) { writes.push([key,value]); return true },
    async picture() { images++; return new Promise(resolve => { finishArt = resolve }) },
  })
  t.after(() => hud.stop())
  let model = newHand()
  const paint = () => hud.paint(tableView({screen:model.screen}, 'zh-HK'), 'zh-HK', false)
  await paint()
  await sleep(5)
  assert.equal(images, 1)
  for (let i = 0; i < 4; i++) { model = move(model,'up'); await paint() }
  assert.deepEqual(writes, ['9','8','7','6'].map(rank=>['rank',rank]))
  assert.equal(pages, 1)
  finishArt(true)
  await sleep(5)
  await paint()
  assert.equal(images, 1)
  assert.equal(writes.length, 4)
})

test('the odds arrive as native text and leave the card image in place', async t => {
  const changes = [], pages = []
  let images = 0
  const hud = nativeHud({
    async page(fields) { pages.push(fields); return true },
    async text(key, value) { changes.push([key,value]); return true },
    async picture() { images++; return true },
  })
  t.after(() => hud.stop())
  const screen = { type:'result', round:opening(10,6,10), selected:0 }
  await hud.paint(tableView({screen},'zh-HK'),'zh-HK',false)
  assert.equal(pages[0].rank,'10')
  const frame = {screen,odds:{win:.203,push:.060,loss:.737,estimated:false}}
  await hud.paint(tableView(frame,'zh-HK'),'zh-HK',false)
  assert.ok(changes.some(([key,value])=>key==='outcome' && value.includes('20.3%') && value.includes('73.7%')))
  assert.ok(changes.every(([key])=>key!=='rank'))
  await sleep(5)
  assert.equal(images, 1)
  await hud.paint(tableView(frame,'en'),'en',false)
  assert.equal(pages.length, 1)
  assert.equal(images, 1)
  assert.ok(changes.some(([key,value])=>key==='note' && value.includes('30.4%')))
  hud.invalidate()
  await hud.paint(tableView(frame,'en'),'en',false)
  await sleep(5)
  assert.equal(images, 2)
})
