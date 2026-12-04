import { face, natural, nextRank, remainingShoe, shoeAfter, total } from './blackjack.ts'
import type { Rank } from './blackjack.ts'
import { choices } from './coach.ts'
import type { Frame } from './coach.ts'
import { nextCardOdds, percentages } from './odds.ts'

export type Language = 'zh-HK' | 'en'

const zh = {
  opening: ['你嘅第一張牌', '你嘅第二張牌', '莊家明牌'], nextDraw: '輸入下一張牌', splitDraw: '分牌後補牌',
  player: '你嘅牌', dealer: '莊家', hand: '手牌', up: '上掃', down: '下掃', choose: '上下掃揀牌',
  tapSave: '點按確認', undo: '連按兩下返回', exit: '連按兩下離開', ten: '10 包括 J、Q、K',
  next: '刀仔估下張', outcomes: ['贏', '和', '輸'], soft: '軟', hard: '硬', best: '建議打法', bestShort: '建議',
  newHand: '點按開新局', change: '上下掃換打法', tapPlay: '點按', empty: '呢個牌值已出晒',
  settled: '全局結果', bust: '爆煲', blackjack: '天生 21 點', stood: '停牌', allDone: '分牌完成',
  exact: '手牌機率', estimate: '手牌估算', net: '全局機率', netEstimate: '全局估算',
  beforePeek: '莊家未查牌', afterPeek: '假設莊家已查牌，冇天生 21 點', s17: '六副牌，莊家軟 17 停牌',
  pickToSee: '入齊三張牌，就會顯示贏面。', calculation: '計算中', resetHint: '點按重新輸入手牌',
  play: { HIT: '叫牌', STAND: '停牌', DOUBLE: '加倍', SPLIT: '分牌', 'NEW HAND': '新一局' },
  title: '陳刀仔 · 廿一點', deckTitle: '刀仔牌桌', phoneForecast: '刀仔睇牌 · 下一張', jack: '積', ace: '煙士',
  phoneReady: '眼鏡已連線', retry: '重新連線中，操作已保留', local: '手機牌桌',
  note: '每局由六副完整牌開始。花色只用作辨認牌圖。', controls: '牌桌操作', back: '返回', confirm: '確認',
}
const en: typeof zh = {
  opening: ['Your first card', 'Your second card', 'Dealer up-card'], nextDraw: 'Enter the next card', splitDraw: 'Deal to split hand',
  player: 'Your cards', dealer: 'Dealer', hand: 'Hand', up: 'Up', down: 'Down', choose: 'Swipe to choose',
  tapSave: 'Tap to save', undo: 'Double tap to undo', exit: 'Double tap to exit', ten: '10 includes J, Q, K',
  next: 'Next card', outcomes: ['Win', 'Push', 'Loss'], soft: 'Soft', hard: 'Hard', best: 'Recommended', bestShort: 'Best',
  newHand: 'Tap for new hand', change: 'Swipe to change play', tapPlay: 'Tap', empty: 'No copies of this value left',
  settled: 'Round outcome', bust: 'Bust', blackjack: 'Blackjack', stood: 'Stand', allDone: 'Split round over',
  exact: 'Hand odds', estimate: 'Hand estimate', net: 'Net round odds', netEstimate: 'Net round estimate',
  beforePeek: 'Before dealer peek', afterPeek: 'After dealer peek: no blackjack', s17: 'Six decks, dealer stands on soft 17',
  pickToSee: 'Enter your cards and the dealer up-card to see the odds.', calculation: 'Calculating', resetHint: 'Tap to clear this hand',
  play: { HIT: 'Hit', STAND: 'Stand', DOUBLE: 'Double', SPLIT: 'Split', 'NEW HAND': 'New hand' },
  title: "Knife’s Blackjack", deckTitle: "Knife’s table", phoneForecast: "Knife’s read · Next card" , jack: 'Jack', ace: 'Ace',
  phoneReady: 'Glasses connected', retry: 'Reconnecting · input queued', local: 'Phone table',
  note: 'Each round starts with six full decks. Suits identify the artwork only.', controls: 'Table controls', back: 'Undo', confirm: 'Confirm',
}
export const copy = (language: Language) => language === 'en' ? en : zh

export interface TableView {
  picker: boolean
  cursor?: Rank
  player: Rank[]
  dealer?: Rank
  playerLabel: string
  stage: string
  field: string
  eyebrow: string
  headline: string
  subline: string
  tally: string
  basis: string
  shortRule: string
  oddsLabel: string
  outcomes?: string[]
  awaitingOdds: boolean
  next?: { jack: string; ace: string }
  primary: string
  secondary: string
}

export function tableView({ screen, odds }: Frame, language: Language): TableView {
  const t = copy(language)
  const round = screen.type === 'opening' ? undefined : screen.round
  const handIndex = round ? Math.min(round.active, round.hands.length - 1) : 0
  const player = screen.type === 'opening' ? screen.cards : screen.round.hands[handIndex].cards
  const playerLabel = round && round.hands.length > 1 ? t.hand + ' ' + (handIndex + 1) + '/' + round.hands.length : t.player
  const done = round && round.active === round.hands.length
  const shoe = round ? remainingShoe(round) : shoeAfter(player)
  const forecast = nextCardOdds(shoe, round && !natural(round) ? round.dealer : undefined)
  const pct = (p: number) => (100 * p).toFixed(1) + '%'
  const tally = player.length ? player.map(face).join(' · ') : '—'
  const view: TableView = {
    picker: screen.type !== 'result', player, dealer: round?.dealer, playerLabel,
    stage: t.deckTitle, field: '', eyebrow: '', headline: '', subline: '', tally, basis: t.s17, shortRule: language === 'en' ? '6 decks · S17' : '六副牌 · S17', oddsLabel: t.exact,
    awaitingOdds: false, next: done ? undefined : { jack: pct(forecast.jack), ace: pct(forecast.ace) },
    primary: t.tapSave, secondary: t.undo,
  }
  if (round && (round.dealer === 1 || round.dealer === 10)) {
    const before = natural(round)
    view.basis = before ? t.beforePeek : t.afterPeek
    view.shortRule = before ? t.beforePeek : language === 'en' ? 'After peek' : '假設莊無天生 21'
  }
  if (round && round.hands.length > 1) view.oddsLabel = odds?.estimated ? t.netEstimate : t.net
  else if (odds?.estimated) view.oddsLabel = t.estimate
  if (odds) view.outcomes = percentages(odds)
  if (screen.type !== 'result') {
    const { cursor } = screen
    view.cursor = cursor
    view.eyebrow = screen.type === 'opening' ? t.opening[player.length] + '   ' + (player.length + 1) + '/3'
      : screen.draw === 'DEAL' ? t.splitDraw + ' · ' + playerLabel : t.play[screen.draw] + ' · ' + t.nextDraw
    view.field = screen.type === 'opening' ? t.opening[player.length] : screen.draw === 'DEAL' ? t.splitDraw : t.nextDraw
    if (screen.type === 'opening') view.stage += '   ' + (player.length + 1) + '/3'
    else view.stage += ' · ' + (screen.draw === 'DEAL' ? playerLabel : t.play[screen.draw])
    view.headline = face(cursor)
    view.subline = t.up + '  ' + face(nextRank(cursor, -1)) + '     ' + t.down + '  ' + face(nextRank(cursor, 1))
    if (!shoe[cursor]) view.primary = t.empty
    if (screen.type === 'opening' && !player.length) view.secondary = t.exit
    view.awaitingOdds = screen.type === 'draw' && screen.draw === 'DEAL' && !odds
    return view
  }

  const list = choices(screen.round)
  const play = list[screen.selected]
  const value = total(player)
  view.subline = (value.soft ? t.soft : t.hard) + ' ' + value.value
  view.eyebrow = done ? t.settled : play === list[0] ? t.best : t.bestShort + ' · ' + t.play[list[0]]
  view.headline = done ? natural(screen.round) ? t.blackjack : screen.round.hands.length > 1 ? t.allDone : value.value > 21 ? t.bust : t.stood : t.play[play]
  const splitForecast = screen.round.hands.length > 1 || play === 'SPLIT'
  if (splitForecast) view.oddsLabel = odds?.estimated ? t.netEstimate : t.net
  view.awaitingOdds = !odds && (done || play !== 'NEW HAND')
  view.primary = done ? t.newHand : play === 'NEW HAND' ? t.resetHint : t.tapPlay + ' · ' + t.play[play]
  view.secondary = done ? t.undo : t.change
  return view
}
