import { afterDraw, nextRank, opening, plays, remainingShoe, split } from './blackjack.ts'
import type { Draw, Play, Rank, Round } from './blackjack.ts'
import type { Odds, Projection } from './odds.ts'

export type Gesture = 'up' | 'down' | 'tap' | 'back'
export type Screen =
  | { type: 'opening'; cards: Rank[]; cursor: Rank }
  | { type: 'draw'; round: Round; draw: Draw; cursor: Rank }
  | { type: 'result'; round: Round; selected: number }
export interface Model { screen: Screen; history: Screen[] }
export interface Frame { screen: Screen; odds?: Odds }
export const newHand = (): Model => ({ screen: { type: 'opening', cards: [], cursor: 10 }, history: [] })

function review(round: Round): Screen {
  if (round.hands[round.active]?.cards.length === 1) return { type: 'draw', round, draw: 'DEAL', cursor: 10 }
  return { type: 'result', round, selected: 0 }
}

export function choices(round: Round): (Play | 'NEW HAND')[] {
  if (!round.hands[round.active]) return ['NEW HAND']
  return [...plays(round), 'NEW HAND']
}

export function move(model: Model, gesture: Gesture): Model | 'exit' {
  const { screen, history } = model
  if (gesture === 'back') {
    if (!history.length) return 'exit'
    return { screen: history[history.length - 1], history: history.slice(0, -1) }
  }
  if (gesture !== 'tap') {
    const step = gesture === 'up' ? -1 : 1
    if (screen.type !== 'result') return { history, screen: { ...screen, cursor: nextRank(screen.cursor, step) } }
    const length = choices(screen.round).length
    return { history, screen: { ...screen, selected: (screen.selected + step + length) % length } }
  }
  let next: Screen
  if (screen.type === 'opening') {
    const cards = [...screen.cards, screen.cursor]
    next = cards.length === 3 ? review(opening(cards[0], cards[1], cards[2])) : { type: 'opening', cards, cursor: 10 }
  } else if (screen.type === 'draw') {
    if (!remainingShoe(screen.round)[screen.cursor]) return model
    next = review(afterDraw(screen.round, screen.cursor, screen.draw))
  } else {
    const { round } = screen
    const choice = choices(round)[screen.selected]
    if (choice === 'NEW HAND') return newHand()
    if (choice === 'STAND') next = review({ ...round, active: round.active + 1 })
    else if (choice === 'SPLIT') next = review(split(round))
    else next = { type: 'draw', round, draw: choice, cursor: 10 }
  }
  return { screen: next, history: [...history, screen] }
}

export function prediction(screen: Screen): { round: Round; choice: Projection } | undefined {
  if (screen.type === 'opening') return
  const { round } = screen
  if (screen.type === 'draw') return screen.draw === 'DEAL' ? { round, choice: 'AUTO' } : undefined
  if (round.active === round.hands.length) return { round, choice: 'AUTO' }
  const choice = choices(round)[screen.selected]
  if (choice !== 'NEW HAND') return { round, choice }
}
