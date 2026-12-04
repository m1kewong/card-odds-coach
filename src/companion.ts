import { face } from './blackjack.ts'
import type { Gesture } from './coach.ts'
import { copy } from './presentation.ts'
import type { Language, TableView } from './presentation.ts'

const el = (id: string) => document.getElementById(id)!
const set = (id: string, value: string) => { const node = el(id); if (node.textContent !== value) node.textContent = value }

export function companionTable(onInput: (gesture: Gesture) => void, onLanguage: (language: Language) => void, signal: AbortSignal) {
  const languages = document.querySelectorAll<HTMLButtonElement>('[data-lang]')
  languages.forEach(b => b.addEventListener('click', () => onLanguage(b.dataset.lang as Language), { signal }))
  document.querySelectorAll<HTMLButtonElement>('[data-input]').forEach(b =>
    b.addEventListener('click', () => onInput(b.dataset.input as Gesture), { signal }))
  const text = document.querySelectorAll<HTMLElement>('[data-i18n]')
  let lastLanguage: Language | undefined
  let lastArt = ''
  return function render(view: TableView, language: Language, status: 'phoneReady' | 'local' | 'retry') {
    const t = copy(language)
    if (lastLanguage !== language) {
      document.documentElement.lang = language
      document.title = t.title
      languages.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === language)))
      text.forEach(item => { item.textContent = String(t[item.dataset.i18n as keyof typeof t]) })
      document.querySelector('.action-bar')!.setAttribute('aria-label', t.controls)
      lastLanguage = language
    }
    set('connection', t[status])
    el('connection').dataset.ready = String(status === 'phoneReady')
    set('eyebrow', view.eyebrow)
    set('headline', view.headline)
    set('subline', view.subline)
    set('player', view.playerLabel + '  ' + view.tally)
    set('dealer', t.dealer + '  ' + (view.dealer ? face(view.dealer) : '—'))
    set('odds-label', view.oddsLabel)
    set('basis', view.basis)
    set('odds-note', view.awaitingOdds ? t.calculation + '…' : !view.outcomes && view.picker ?
      (view.dealer ? t.nextDraw : t.pickToSee) : '')
    set('guide', [view.primary, view.secondary, ...(view.picker ? [t.ten] : [])].join(' · '))
    set('confirm', view.picker ? t.confirm : view.primary)
    const ranks = view.cursor === 10 ? [13, 12, 11, 10] : view.cursor ? [view.cursor] : view.player.slice(-5)
    if (lastArt !== ranks.join(',')) {
      el('art').replaceChildren(...ranks.map((rank, i) => {
        const card = document.createElement('span'); card.className = 'card'
        const position = i - (ranks.length - 1) / 2
        card.style.setProperty('--sx', (rank - 1) % 7 * 100 / 6 + '%')
        card.style.setProperty('--sy', Math.floor((rank - 1) / 7) * 100 + '%')
        card.style.setProperty('--offset', position * (ranks.length > 3 ? 32 : 43) + '%')
        card.style.setProperty('--tilt', position * 8 + 'deg')
        return card
      }))
      lastArt = ranks.join(',')
    }
    const outcomes = el('outcomes')
    const visible = [0, 2]
    if (!outcomes.childElementCount) visible.forEach(() => {
      const cell = document.createElement('div')
      cell.append(document.createElement('span'), document.createElement('b'))
      outcomes.append(cell)
    })
    Array.from(outcomes.children).forEach((cell, i) => {
      cell.firstElementChild!.textContent = t.outcomes[visible[i]]
      cell.lastElementChild!.textContent = view.outcomes?.[visible[i]] ?? '—'
    })
    el('push-details').hidden = !view.outcomes
    set('push', view.outcomes?.[1] ?? '')
    el('forecast').hidden = !view.tenChance
    set('ten-chance', view.tenChance ?? '')
  }
}
