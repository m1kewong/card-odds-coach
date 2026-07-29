import {
  CreateStartUpPageContainer,
  ListContainerProperty,
  ListItemContainerProperty,
  OsEventTypeList,
  RebuildPageContainer,
  TextContainerProperty,
  waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk'

type Screen = 'intro' | 'first-card' | 'second-card' | 'dealer-card' | 'result'
type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
type Advice = { action: string; rationale: string; label: string }

const VIEWPORT = { width: 576, height: 288 }
const ranks: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const rankValue: Record<Rank, number> = { A: 11, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10 }

const state: { screen: Screen; first: Rank | null; second: Rank | null; dealer: Rank | null } = {
  screen: 'intro',
  first: null,
  second: null,
  dealer: null,
}

declare global { interface Window { __cardOddsCoachUnsubscribe?: () => void } }
window.__cardOddsCoachUnsubscribe?.()

const bridge = await waitForEvenAppBridge()
let selectionInFlight = false

function text(id: number, name: string, content: string, yPosition: number, height: number): TextContainerProperty {
  return new TextContainerProperty({
    xPosition: 14, yPosition, width: VIEWPORT.width - 28, height,
    borderWidth: 0, borderColor: 15, paddingLength: 0,
    containerID: id, containerName: name, content, isEventCapture: 0,
  })
}

function list(items: string[], yPosition: number, height: number, id: number): ListContainerProperty {
  return new ListContainerProperty({
    xPosition: 14, yPosition, width: VIEWPORT.width - 28, height,
    borderWidth: 0, borderColor: 15, paddingLength: 0,
    containerID: id, containerName: 'coach-menu', isEventCapture: 1,
    itemContainer: new ListItemContainerProperty({
      itemCount: items.length, itemWidth: VIEWPORT.width - 28,
      isItemSelectBorderEn: 1, itemName: items,
    }),
  })
}

function card(rank: Rank | null): string { return `┌───┐\n│ ${rank ?? '?'} │\n└───┘` }

function total(): { value: number; soft: boolean; pair: boolean } {
  if (!state.first || !state.second) return { value: 0, soft: false, pair: false }
  let value = rankValue[state.first] + rankValue[state.second]
  const aces = Number(state.first === 'A') + Number(state.second === 'A')
  if (value > 21 && aces) value -= 10
  return { value, soft: aces > 0 && value <= 21 && rankValue[state.first] + rankValue[state.second] === value, pair: state.first === state.second }
}

function dealerValue(): number { return state.dealer ? rankValue[state.dealer] : 0 }

function advice(): Advice {
  const hand = total(); const dealer = dealerValue(); const first = state.first
  if (hand.pair && first) {
    if (first === 'A' || first === '8') return { action: 'SPLIT', rationale: 'Turn one difficult hand into two.', label: 'Pair rule' }
    if (first === '10') return { action: 'STAND', rationale: 'A 20 is already strong.', label: 'Pair rule' }
    if (first === '5') return dealer <= 9
      ? { action: 'DOUBLE', rationale: 'Pair of 5s plays as a hard 10 against this up-card.', label: 'Pair rule' }
      : { action: 'HIT', rationale: 'Pair of 5s plays as a hard 10 against a strong up-card.', label: 'Pair rule' }
    if (first === '9') return { action: [2, 3, 4, 5, 6, 8, 9].includes(dealer) ? 'SPLIT' : 'STAND', rationale: 'Split versus weak or mid dealer cards.', label: 'Pair rule' }
    if (first === '7' || first === '6') return { action: dealer <= (first === '7' ? 7 : 6) ? 'SPLIT' : 'HIT', rationale: 'Split only against the weaker up-cards.', label: 'Pair rule' }
    if (first === '4') return { action: dealer === 5 || dealer === 6 ? 'SPLIT' : 'HIT', rationale: 'Split 4s only into a weak dealer.', label: 'Pair rule' }
    if (first === '3' || first === '2') return { action: dealer <= 7 ? 'SPLIT' : 'HIT', rationale: 'Split versus 2 through 7.', label: 'Pair rule' }
  }
  if (hand.soft) {
    if (hand.value >= 19) return { action: 'STAND', rationale: 'Soft 19 or 20 is strong.', label: 'Soft total' }
    if (hand.value === 18) return { action: dealer >= 3 && dealer <= 6 ? 'DOUBLE' : dealer <= 8 ? 'STAND' : 'HIT', rationale: 'Soft 18 changes with the dealer card.', label: 'Soft total' }
    if (hand.value === 17) return { action: dealer >= 3 && dealer <= 6 ? 'DOUBLE' : 'HIT', rationale: 'Build value only versus a weak dealer.', label: 'Soft total' }
    if (hand.value >= 15) return { action: dealer >= 4 && dealer <= 6 ? 'DOUBLE' : 'HIT', rationale: 'Soft total gains from one card only versus a weaker dealer.', label: 'Soft total' }
    return { action: dealer >= 5 && dealer <= 6 ? 'DOUBLE' : 'HIT', rationale: 'Soft low totals should improve.', label: 'Soft total' }
  }
  if (hand.value >= 17) return { action: 'STAND', rationale: 'Hard 17 or more should hold.', label: 'Hard total' }
  if (hand.value >= 13) return { action: dealer <= 6 ? 'STAND' : 'HIT', rationale: 'Stand only when the dealer is weak.', label: 'Hard total' }
  if (hand.value === 12) return { action: dealer >= 4 && dealer <= 6 ? 'STAND' : 'HIT', rationale: 'Hard 12 stands only versus 4 to 6.', label: 'Hard total' }
  if (hand.value === 11) return { action: 'DOUBLE', rationale: 'Eleven is a high-value double.', label: 'Hard total' }
  if (hand.value === 10) return { action: dealer <= 9 ? 'DOUBLE' : 'HIT', rationale: 'Double unless the dealer shows 10.', label: 'Hard total' }
  if (hand.value === 9) return { action: dealer >= 3 && dealer <= 6 ? 'DOUBLE' : 'HIT', rationale: 'Double only versus 3 to 6.', label: 'Hard total' }
  return { action: 'HIT', rationale: 'A low hard total needs another card.', label: 'Hard total' }
}

function buildPage(): { textObject: TextContainerProperty[]; listObject: ListContainerProperty[] } {
  const textObject: TextContainerProperty[] = []
  let menu: string[] = []; let listY = 84; let listHeight = 156
  const footer = 'Scroll: select  •  Tap: confirm  •  Double-tap: exit'
  if (state.screen === 'intro') {
    textObject.push(text(1, 'headline', 'CARD ODDS COACH  /  BLACKJACK', 10, 30), text(2, 'body', 'Practice basic strategy from the initial deal.\nLocal training aid — not a casino prediction.', 48, 48), text(3, 'footer', footer, 258, 20))
    menu = ['Start Blackjack coach']
  } else if (state.screen === 'first-card' || state.screen === 'second-card' || state.screen === 'dealer-card') {
    const step = state.screen === 'first-card' ? 'PLAYER CARD 1' : state.screen === 'second-card' ? 'PLAYER CARD 2' : 'DEALER UP-CARD'
    const shown = state.screen === 'first-card' ? `${card(null)}    ${card(null)}                 ${card(null)}` : state.screen === 'second-card' ? `${card(state.first)}    ${card(null)}                 ${card(null)}` : `${card(state.first)}    ${card(state.second)}                 ${card(null)}`
    textObject.push(text(1, 'headline', step, 10, 30), text(2, 'cards', `YOU                              DEALER\n${shown}`, 48, 84), text(3, 'footer', footer, 258, 20))
    menu = ['Back', ...ranks.map(rank => `Select ${rank}`)]
    listY = 142; listHeight = 106
  } else {
    const hand = total(); const result = advice()
    textObject.push(
      text(1, 'headline', `BLACKJACK COACH  /  ${result.label.toUpperCase()}`, 10, 30),
      text(2, 'cards', `YOU                              DEALER\n${card(state.first)}    ${card(state.second)}                 ${card(state.dealer)}`, 44, 84),
      text(3, 'advice', `BEST PLAY: ${result.action}\nHard/soft total: ${hand.value}${hand.soft ? ' soft' : ''}\n${result.rationale}`, 132, 74),
      text(4, 'footer', 'Training aid only — no outcome is guaranteed.', 258, 20),
    )
    menu = ['New hand', 'Back: dealer card']
    listY = 214; listHeight = 36
  }
  return { textObject, listObject: [list(menu, listY, listHeight, textObject.length + 1)] }
}

async function render(rebuild = true): Promise<void> {
  const page = buildPage(); const payload = { containerTotalNum: page.textObject.length + page.listObject.length, textObject: page.textObject, listObject: page.listObject }
  if (rebuild) await bridge.rebuildPageContainer(new RebuildPageContainer(payload))
  else await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(payload))
}

async function select(index: number): Promise<void> {
  if (state.screen === 'intro') { state.screen = 'first-card'; await render(); return }
  if (state.screen === 'result') {
    if (index === 0) { state.screen = 'first-card'; state.first = null; state.second = null; state.dealer = null }
    else state.screen = 'dealer-card'
    await render(); return
  }
  if (index === 0) {
    if (state.screen === 'first-card') state.screen = 'intro'
    else if (state.screen === 'second-card') state.screen = 'first-card'
    else state.screen = 'second-card'
    await render(); return
  }
  const rank = ranks[index - 1]; if (!rank) return
  if (state.screen === 'first-card') { state.first = rank; state.screen = 'second-card' }
  else if (state.screen === 'second-card') { state.second = rank; state.screen = 'dealer-card' }
  else { state.dealer = rank; state.screen = 'result' }
  await render()
}

await render(false)
const unsubscribe = bridge.onEvenHubEvent(event => {
  if (event.sysEvent?.eventType === OsEventTypeList.DOUBLE_CLICK_EVENT) { bridge.shutDownPageContainer(1); return }
  const listEvent = event.listEvent
  if (!listEvent || listEvent.containerName !== 'coach-menu') return
  if ((listEvent.eventType ?? OsEventTypeList.CLICK_EVENT) !== OsEventTypeList.CLICK_EVENT) return
  if (selectionInFlight) return
  selectionInFlight = true
  void select(listEvent.currentSelectItemIndex ?? 0).finally(() => { selectionInFlight = false })
})
window.__cardOddsCoachUnsubscribe = unsubscribe
window.addEventListener('beforeunload', () => unsubscribe())
