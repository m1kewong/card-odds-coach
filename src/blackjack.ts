export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type Play = 'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT'
export type Draw = 'HIT' | 'DOUBLE' | 'DEAL'
export interface Hand { cards: Rank[]; wager: 1 | 2 }
/** Earlier hands are finished. Only the active hand can accept a card. */
export interface Round { dealer: Rank; hands: Hand[]; active: number }

export const ranks: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
export const maxHands = 4
export const face = (rank: Rank) => rank === 1 ? 'A' : String(rank)
export const nextRank = (rank: Rank, direction: number) => ranks[(rank - 1 + direction + 10) % 10]

export function shoeAfter(seen: readonly Rank[]) {
  const counts = [0, 24, 24, 24, 24, 24, 24, 24, 24, 24, 96]
  for (const rank of seen) counts[rank]--
  return counts
}

export function remainingShoe(round: Round) {
  return shoeAfter([round.dealer, ...round.hands.flatMap(hand => hand.cards)])
}

export function total(cards: readonly Rank[]) {
  const low = cards.reduce<number>((sum, rank) => sum + rank, 0)
  const soft = low <= 11 && cards.includes(1)
  return { value: low + (soft ? 10 : 0), soft }
}

export function natural(round: Round) {
  const cards = round.hands[0].cards
  return round.hands.length === 1 && cards.length === 2 && cards.includes(1) && cards.includes(10)
}

export function opening(first: Rank, second: Rank, dealer: Rank): Round {
  const round: Round = { dealer, hands: [{ cards: [first, second], wager: 1 }], active: 0 }
  if (natural(round)) round.active = 1
  return round
}

// Six decks, S17, double after split, no surrender. A is 11 for chart columns.
export function strategy(cards: readonly Rank[], upcard: Rank, handCount = 1): Play {
  const d = upcard === 1 ? 11 : upcard
  const pair = cards.length === 2 && cards[0] === cards[1] ? cards[0] : null
  if (pair && handCount < maxHands) {
    switch (pair) {
      case 1: case 8: return 'SPLIT'
      case 2: case 3: case 7: if (d <= 7) return 'SPLIT'; break
      case 4: if (d === 5 || d === 6) return 'SPLIT'; break
      case 6: if (d <= 6) return 'SPLIT'; break
      case 9: if (d <= 9 && d !== 7) return 'SPLIT'; break
    }
  }
  const { value, soft } = total(cards)
  const canDouble = cards.length === 2
  if (soft) {
    if (value >= 19) return 'STAND'
    if (value === 18) {
      if (d >= 3 && d <= 6 && canDouble) return 'DOUBLE'
      return d <= 8 ? 'STAND' : 'HIT'
    }
    const minDealer = value === 17 ? 3 : value >= 15 ? 4 : 5
    return canDouble && d >= minDealer && d <= 6 ? 'DOUBLE' : 'HIT'
  }
  if (value >= 17 || (value >= 13 && d <= 6) || (value === 12 && d >= 4 && d <= 6)) return 'STAND'
  if (canDouble && ((value === 11 && d <= 10) || (value === 10 && d <= 9) || (value === 9 && d >= 3 && d <= 6))) return 'DOUBLE'
  return 'HIT'
}

export function plays(round: Round): Play[] {
  const cards = round.hands[round.active].cards
  const best = strategy(cards, round.dealer, round.hands.length)
  const options: Play[] = ['HIT', 'STAND']
  if (cards.length === 2) {
    options.push('DOUBLE')
    if (cards[0] === cards[1] && round.hands.length < maxHands) options.push('SPLIT')
  }
  return [best, ...options.filter(play => play !== best)]
}

export function split(round: Round): Round {
  const rank = round.hands[round.active].cards[0]
  const hands = round.hands.slice()
  hands.splice(round.active, 1, { cards: [rank], wager: 1 }, { cards: [rank], wager: 1 })
  return { ...round, hands }
}

export function afterDraw(round: Round, rank: Rank, draw: Draw): Round {
  const current = round.hands[round.active]
  const cards = [...current.cards, rank]
  const hands = round.hands.slice()
  hands[round.active] = { cards, wager: draw === 'DOUBLE' ? 2 : current.wager }
  const stop = draw === 'DOUBLE' || (draw === 'DEAL' && cards[0] === 1) || total(cards).value >= 21
  return { ...round, hands, active: round.active + Number(stop) }
}
