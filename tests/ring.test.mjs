import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { tableView } from '../src/presentation.ts'
import { createController, readGesture } from '../src/ring.ts'

const view = frame => tableView(frame, 'en')

async function until(check) {
  const end = performance.now() + 3000
  while (!check()) {
    if (performance.now() >= end) assert.fail('Timed out waiting for glasses frame')
    await sleep(2)
  }
}
function display(overrides = {}) {
  const frames = []
  async function record(text) { frames.push(text); return true }
  const port = {create:record, update:record, rebuild:record, exit:async () => true, status() {}, ...overrides}
  return {frames, port}
}

test('G2 envelopes preserve omitted zero-valued taps and ignore unrelated traffic', () => {
  assert.equal(readGesture({sysEvent:{}}),'tap')
  assert.equal(readGesture({textEvent:{containerName:'blackjack'}}),'tap')
  assert.equal(readGesture({sysEvent:{},textEvent:{eventType:2}}),'down')
  assert.equal(readGesture({textEvent:{eventType:1}}),'up')
  assert.equal(readGesture({textEvent:{eventType:3}}),'back')
  assert.equal(readGesture({sysEvent:{eventType:3},textEvent:{}}),'back')
  for (const e of [{}, {audioEvent:{}}, {listEvent:{}}, {sysEvent:{eventType:4}}, {textEvent:{containerName:'other'}}])
    assert.equal(readGesture(e),undefined)
})

test('delayed acknowledgement preserves every tap and swipe in arrival order', async t => {
  let release, held = true
  const {port, frames} = display()
  port.update = async text => {
    if (held) { held = false; await new Promise(resolve => { release = resolve }) }
    frames.push(text); return true
  }
  const coach = createController(port)
  t.after(() => coach.stop())
  coach.start()
  for (const gesture of ['tap','up','up','up','up','tap','tap','tap','down','down','tap']) coach.input(gesture)
  await until(() => release)
  assert.equal(frames.length,1)
  assert.match(view(frames[0]).eyebrow, /Your first card/)
  release()
  await until(() => view(frames.at(-1)).outcomes?.[0] === '35.1%')
  assert.deepEqual(view(frames.at(-1)).player, [10, 6, 2])
  assert.equal(view(frames.at(-1)).dealer, 10)
  assert.equal(view(frames.at(-1)).headline, 'Stand')
  assert.equal(frames.filter(frame => view(frame).eyebrow.startsWith('Your second card')).length,2)
})

test('a rejected update and failed rebuild retry the same card before applying later inputs', async t => {
  const {port,frames} = display()
  let fail = true
  const attempts = [], notices = []
  port.update = async text => { attempts.push(text); if (fail) return false; frames.push(text); return true }
  port.rebuild = async text => { attempts.push(text); throw Error('link lost') }
  port.status = text => notices.push(text)
  const coach = createController(port)
  t.after(() => coach.stop())
  coach.start()
  coach.input('tap')
  await until(() => notices.length)
  assert.equal(attempts.length,2)
  assert.deepEqual(attempts[0],attempts[1])
  assert.match(view(frames.at(-1)).eyebrow, /Your first card/)
  coach.input('down'); coach.input('tap'); coach.input('tap')
  fail = false
  await until(() => view(frames.at(-1)).outcomes?.[0] === '92.6%')
  assert.deepEqual(attempts[0],attempts[2])
  assert.equal(view(frames.at(-1)).headline, 'Blackjack')
  assert.deepEqual(view(frames.at(-1)).player, [10, 1])
})

test('a late odds update cannot replace the hand reached by undo or new hand', async t => {
  const {port,frames} = display()
  const coach = createController(port)
  t.after(() => coach.stop())
  coach.start()
  for (const g of ['down','tap','down','tap','up','up','up','up','tap']) coach.input(g)
  await until(() => frames.at(-1) && view(frames.at(-1)).headline === 'Split')
  coach.input('back')
  await until(() => view(frames.at(-1)).eyebrow.startsWith('Dealer up-card'))
  const last = frames.at(-1)
  await sleep(160)
  assert.equal(frames.at(-1),last)
  assert.equal(view(last).outcomes, undefined)
})

test('a bridge attach or language change during startup redraws the current screen', async t => {
  let finish
  const {port, frames} = display()
  port.create = async frame => { frames.push(frame); return await new Promise(resolve => { finish = resolve }) }
  const coach = createController(port)
  t.after(() => coach.stop())
  coach.start()
  await until(() => finish)
  coach.refresh()
  finish(true)
  await until(() => frames.length === 2)
  assert.deepEqual(frames[0], frames[1])
})
