import { afterDraw, natural, ranks, remainingShoe, split, strategy, total } from './blackjack.ts'
import type { Play, Rank, Round } from './blackjack.ts'

export type Projection = Play | 'AUTO'
export interface Odds { win: number; push: number; loss: number; estimated: boolean }
const samples = 50_000

/** The unseen shoe includes the dealer hole card. A US peek restricts that
 * card, so the player's next card is not uniformly drawn from the whole shoe. */
export function nextCardOdds(shoe: readonly number[], dealerAfterPeek?: Rank) {
  const left = shoe.reduce((a, b) => a + b, 0)
  const blocked = dealerAfterPeek === 1 ? 10 : dealerAfterPeek === 10 ? 1 : 0
  function probability(rank: Rank) {
    if (!blocked) return shoe[rank] / left
    const holeMass = rank === blocked ? 0 : shoe[rank] / (left - shoe[blocked])
    return (shoe[rank] - holeMass) / (left - 1)
  }
  // The fast input groups the four ten-point faces. Conditional on that input
  // each of the four is equally likely within the remaining ten-point cards.
  return { jack: probability(10) / 4, ace: probability(1) }
}

function settle(value: number, dealer: number) {
  if (value > 21) return -1
  return dealer > 21 || value > dealer ? 1 : Math.sign(value - dealer)
}

function addMass(odds: Odds, net: number, mass: number) {
  if (net > 0) odds.win += mass
  else if (net === 0) odds.push += mass
  else odds.loss += mass
}

// Integrate the shared dealer once per runout, also for a finished split round.
function dealerTree(shoe: number[], left: number, low: number, ace: boolean, mass: number, payouts: number[], odds: Odds) {
  const value = low + (ace && low <= 11 ? 10 : 0)
  if (value >= 17) {
    addMass(odds, payouts[Math.min(value, 22) - 17], mass)
    return
  }
  for (const rank of ranks) {
    const count = shoe[rank]
    if (!count) continue
    shoe[rank]--
    dealerTree(shoe, left - 1, low + rank, ace || rank === 1, mass * count / left, payouts, odds)
    shoe[rank]++
  }
}

function payouts(round: Round) {
  const values = round.hands.map(hand => total(hand.cards).value)
  return [17, 18, 19, 20, 21, 22].map(dealer =>
    values.reduce((net, value, i) => net + round.hands[i].wager * settle(value, dealer), 0))
}

function* exact(round: Round, shoe: number[], blocked: number, drawOne: boolean): Generator<void, Odds> {
  const odds: Odds = { win: 0, push: 0, loss: 0, estimated: false }
  const left = shoe.reduce((sum, count) => sum + count)
  const eligible = left - shoe[blocked]
  const settled = payouts(round)
  const after = drawOne ? ranks.map(rank => payouts(afterDraw(round, rank, 'HIT'))) : []
  for (const hole of ranks) {
    if (hole === blocked || !shoe[hole]) continue
    const holeMass = shoe[hole] / eligible
    const low = round.dealer + hole
    const ace = round.dealer === 1 || hole === 1
    shoe[hole]--
    if (drawOne) {
      for (const rank of ranks) {
        const mass = holeMass * shoe[rank] / (left - 1)
        if (!mass) continue
        shoe[rank]--
        dealerTree(shoe, left - 2, low, ace, mass, after[rank - 1], odds)
        shoe[rank]++
      }
    } else dealerTree(shoe, left - 1, low, ace, holeMass, settled, odds)
    shoe[hole]++
    yield
  }
  return odds
}

function* simulate(initial: Round, first: Projection, base: number[], blocked: number): Generator<void, Odds> {
  const odds: Odds = { win: 0, push: 0, loss: 0, estimated: true }
  const size = base.reduce((sum, count) => sum + count)
  // A fixed nonzero seed keeps revisiting a hand from changing its estimate.
  let seed = 0x6d2b79f5
  const shoe = base.slice()
  let left = size
  function draw(exclude = 0): Rank {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
    let ticket = Math.floor(((seed >>> 0) / 2 ** 32) * (left - shoe[exclude]))
    for (const rank of ranks) {
      if (rank === exclude) continue
      ticket -= shoe[rank]
      if (ticket < 0) { shoe[rank]--; left--; return rank }
    }
    throw new Error('Empty shoe')
  }
  for (let trial = 0; trial < samples; trial++) {
    for (const rank of ranks) shoe[rank] = base[rank]
    left = size
    const hole = draw(blocked)
    let round = initial
    let choice = first
    while (round.active < round.hands.length) {
      const cards = round.hands[round.active].cards
      if (cards.length === 1) {
        round = afterDraw(round, draw(), 'DEAL')
      } else {
        const action: Play = choice === 'AUTO' ? strategy(cards, round.dealer, round.hands.length) : choice
        if (action === 'STAND') round = { ...round, active: round.active + 1 }
        else if (action === 'SPLIT') round = split(round)
        else round = afterDraw(round, draw(), action)
      }
      choice = 'AUTO'
    }
    const house = [round.dealer, hole]
    while (total(house).value < 17) house.push(draw())
    const dealerValue = total(house).value
    const net = round.hands.reduce((sum, h) => sum + h.wager * settle(total(h.cards).value, dealerValue), 0)
    addMass(odds, net, 1)
    if ((trial + 1) % 256 === 0) yield
  }
  return { win: odds.win / samples, push: odds.push / samples, loss: odds.loss / samples, estimated: true }
}

/** Fixed six-deck shoe. A playable hand conditions on the US dealer peek. */
export function* project(round: Round, choice: Projection): Generator<void, Odds> {
  const shoe = remainingShoe(round)
  const blocked = round.dealer === 1 ? 10 : round.dealer === 10 ? 1 : 0
  if (natural(round)) {
    const push = shoe[blocked] / shoe.reduce((sum, count) => sum + count)
    return { win: 1 - push, push, loss: 0, estimated: false }
  }
  if (round.hands.every(hand => total(hand.cards).value > 21)) return { win: 0, push: 0, loss: 1, estimated: false }
  const last = round.active === round.hands.length - 1
  if (round.active === round.hands.length || (last && choice === 'STAND')) return yield* exact(round, shoe, blocked, false)
  // On a single wager doubling changes the amount, not the sign of the result.
  // Other live split hands must share the same hole card and finite shoe.
  if (round.hands.length === 1) {
    const endsAfterHit = choice === 'HIT' && ranks.every(rank => {
      const cards = [...round.hands[0].cards, rank]
      return total(cards).value >= 21 || strategy(cards, round.dealer) === 'STAND'
    })
    if (choice === 'DOUBLE' || endsAfterHit) return yield* exact(round, shoe, blocked, true)
  }
  return yield* simulate(round, choice, shoe, blocked)
}

/** Allocate rounding tenths so the three percentages always total 100.0%. */
export function percentages(odds: Odds) {
  const raw = [odds.win, odds.push, odds.loss].map(p => p * 1000)
  const units = raw.map(Math.floor)
  const order = [0, 1, 2].sort((a, b) => (raw[b] - units[b]) - (raw[a] - units[a]))
  const missing = 1000 - units.reduce((sum, n) => sum + n)
  for (const i of order.slice(0, missing)) units[i]++
  return units.map(n => (n / 10).toFixed(1) + '%')
}
