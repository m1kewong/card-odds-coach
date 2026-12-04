import assert from 'node:assert/strict'
import test from 'node:test'
import { afterDraw, natural, nextRank, opening, plays, ranks, remainingShoe, split, strategy, total } from '../src/blackjack.ts'
import { tableView } from '../src/presentation.ts'
import { move, newHand, prediction } from '../src/coach.ts'
import { nextTenChance, percentages, project } from '../src/odds.ts'

function odds(round, choice) {
  const job = project(round, choice)
  let step = job.next()
  while (!step.done) step = job.next()
  const result = step.value
  assert.ok(Math.abs(result.win + result.loss + result.push - 1) < 1e-10)
  assert.ok([result.win, result.push, result.loss].every(p => p >= 0 && p <= 1 + 1e-10))
  return result
}

// Independent transcription of the S17 chart. Columns are dealer 2..10, A.
const soft = {13:'HHHDDHHHHH',14:'HHHDDHHHHH',15:'HHDDDHHHHH',16:'HHDDDHHHHH',17:'HDDDDHHHHH',18:'SDDDDSSHHH',19:'SSSSSSSSSS',20:'SSSSSSSSSS'}
const hard = {9:'HDDDDHHHHH',10:'DDDDDDDDHH',11:'DDDDDDDDDH',12:'HHSSSHHHHH',13:'SSSSSHHHHH',14:'SSSSSHHHHH',15:'SSSSSHHHHH',16:'SSSSSHHHHH'}
const pairs = {1:[2,3,4,5,6,7,8,9,10,1],2:[2,3,4,5,6,7],3:[2,3,4,5,6,7],4:[5,6],6:[2,3,4,5,6],7:[2,3,4,5,6,7],8:[2,3,4,5,6,7,8,9,10,1],9:[2,3,4,5,6,8,9]}
function chart(a,b,d) {
  if (a === b && pairs[a]?.includes(d)) return 'SPLIT'
  const hasAce = a === 1 || b === 1
  const value = a + b + (hasAce ? 10 : 0)
  const row = (hasAce ? soft[value] : hard[value]) ?? (value >= 17 ? 'SSSSSSSSSS' : 'HHHHHHHHHH')
  return {S:'STAND', D:'DOUBLE', H:'HIT'}[row[d === 1 ? 9 : d-2]]
}

test('every ordered opening is a natural or agrees with the multi-deck S17/DAS chart', () => {
  let naturals = 0
  for (const a of ranks) for (const b of ranks) for (const d of ranks) {
    const round = opening(a,b,d)
    if ((a === 1 && b === 10) || (a === 10 && b === 1)) {
      assert.ok(natural(round)); assert.equal(round.active, 1); naturals++
    } else assert.equal(plays(round)[0], chart(a,b,d), [a,b,d].join('/'))
  }
  assert.equal(naturals, 20)
  assert.deepEqual(total([1,1]), { value:12, soft:true })
  assert.deepEqual(total([1,1,9,8]), { value:19, soft:false })
  assert.equal(strategy([1,2,5], 4), 'STAND')
  assert.equal(strategy([5,3,3], 8), 'HIT')
})

test('seven gestures open 10,6 versus 10, subsequent hits keep the hand and dealer, back edits one card', () => {
  const enter = (model, ...events) => events.reduce((state, event) => move(state, event), model)
  const hand = enter(newHand(), 'tap','up','up','up','up','tap','tap')
  assert.deepEqual(prediction(hand.screen), { round:opening(10,6,10), choice:'HIT' })
  const draw = move(hand,'tap')
  assert.equal(draw.screen.cursor,10)
  const eighteen = enter(draw,'down','down','tap')
  assert.deepEqual(eighteen.screen.round.hands[0].cards,[10,6,2])
  assert.deepEqual(plays(eighteen.screen.round), ['STAND','HIT'])
  const corrected = move(eighteen,'back')
  assert.equal(corrected.screen.cursor,2)
  const bust = enter(corrected,'up','up','tap')
  assert.equal(bust.screen.round.dealer,10)
  assert.deepEqual(percentages(odds(bust.screen.round,'AUTO')), ['0.0%','0.0%','100.0%'])
  assert.deepEqual(move(bust,'tap'),newHand())
  assert.equal(move(newHand(),'back'),'exit')
  assert.equal(nextRank(10,1),1)
  assert.equal(nextRank(1,-1),10)
})

test('split hands share cards and wagers, split aces stop after one card and 21 on a split is ordinary', () => {
  let round = split(opening(1,1,6))
  round = afterDraw(round,10,'DEAL')
  assert.equal(round.active,1)
  round = afterDraw(round,1,'DEAL')
  assert.equal(round.active,2)
  assert.equal(natural(round),false)
  assert.equal(remainingShoe(round)[1],21)
  round = afterDraw(split(opening(8,8,6)),3,'DEAL')
  assert.ok(plays(round).includes('DOUBLE'))
  round = afterDraw(round,10,'DOUBLE')
  assert.equal(round.hands[0].wager,2)
  assert.equal(round.active,1)
  let four = opening(8,8,6)
  for (let n=0; n<3; n++) four = afterDraw(split(four),8,'DEAL')
  assert.equal(four.hands.length,4)
  assert.ok(!plays(four).includes('SPLIT'))
})

test('finite-shoe probabilities match independent enumeration of 10,6 v 10 after the peek', () => {
  const round = opening(10,6,10)
  for (const [choice, expected] of [['HIT',[.202745,.059835,.737420]], ['STAND',[.229523,0,.770477]]]) {
    const result = odds(round, choice)
    assert.equal(result.estimated, false)
    for (const [i,p] of [result.win,result.push,result.loss].entries()) assert.ok(Math.abs(p-expected[i])<.000002)
  }
  const next = afterDraw(round,2,'HIT')
  assert.deepEqual(percentages(odds(next,'STAND')), ['35.1%','12.1%','52.8%'])
  assert.deepEqual(percentages(odds(round,'DOUBLE')), percentages(odds(round,'HIT')))
})

test('natural before the peek, bust and opposing split results are settled correctly', () => {
  assert.equal(odds(opening(1,10,6),'AUTO').win,1)
  assert.equal(odds(opening(1,10,10),'AUTO').push,23/309)
  assert.equal(odds(opening(1,10,1),'AUTO').push,95/309)
  const mixed = { dealer:6, active:2, hands:[{cards:[8,3,10],wager:1},{cards:[8,8,10],wager:1}] }
  const result = odds(mixed,'AUTO')
  assert.equal(result.win,0)
  assert.ok(result.push > .8 && result.loss > 0)
  mixed.hands[1].wager = 2
  assert.deepEqual(percentages(odds(mixed,'AUTO')), ['0.0%','0.0%','100.0%'])
})

test('split and multi-hit estimates are deterministic, conditional on the selected play, and clearly labelled', () => {
  const round = opening(1,1,6)
  const estimate = odds(round,'SPLIT')
  assert.deepEqual(estimate,odds(round,'SPLIT'))
  assert.equal(estimate.estimated,true)
  assert.ok(estimate.win > .50 && estimate.push > .12 && estimate.loss > .15)
  assert.equal(tableView({ screen:{ type:'result', round, selected:0 }, odds:estimate }, 'en').oddsLabel, 'Net round estimate')
  assert.ok(odds(opening(5,6,1),'HIT').estimated)
})

test('next ten-value draw matches an independent enumeration of the hole card and next card', () => {
  for (const dealer of [1, 6, 10]) {
    const shoe = remainingShoe(opening(2, 6, dealer))
    const unseen = ranks.flatMap(rank => Array(shoe[rank]).fill(rank))
    const blocked = dealer === 1 ? 10 : dealer === 10 ? 1 : 0
    let all = 0, tens = 0
    for (let hole = 0; hole < unseen.length; hole++) {
      if (unseen[hole] === blocked) continue
      for (let draw = 0; draw < unseen.length; draw++) {
        if (draw === hole) continue
        all++
        if (unseen[draw] === 10) tens++
      }
    }
    const got = nextTenChance(shoe, dealer)
    assert.ok(Math.abs(got - tens / all) < 1e-12)
  }
})

test('Hong Kong Chinese and English describe the same cards, action and probabilities', () => {
  const round = opening(10, 6, 10)
  const frame = {screen: {type:'result', round, selected:0}, odds:odds(round, 'HIT')}
  const zh = tableView(frame, 'zh-HK'), en = tableView(frame, 'en')
  assert.equal(zh.headline, '叫牌')
  assert.equal(en.headline, 'Hit')
  assert.deepEqual(zh.player, en.player)
  assert.deepEqual(zh.outcomes, ['20.3%', '6.0%', '73.7%'])
  assert.deepEqual(zh.outcomes, en.outcomes)
  assert.equal(zh.tenChance, '30.4%')
  assert.equal(zh.tenChance, en.tenChance)
  const hit = afterDraw(round,2,'HIT')
  assert.equal(tableView({screen:{type:'result',round:hit,selected:0}}, 'en').tenChance, '30.5%')
  assert.equal(tableView({screen:newHand().screen}, 'zh-HK').tenChance, undefined)
  for (const done of [opening(1,10,10), afterDraw(round,5,'HIT'), afterDraw(round,10,'HIT')]) {
    assert.equal(tableView({screen:{type:'result',round:done,selected:0}}, 'zh-HK').tenChance, undefined)
  }
  assert.equal(tableView({screen:{type:'result',round,selected:3}}, 'en').tenChance, undefined)
})
