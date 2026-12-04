import { face } from './blackjack.ts'
import { copy } from './presentation.ts'
import type { Language, TableView } from './presentation.ts'

export function hudFields(view: TableView, language: Language) {
  const t = copy(language)
  const hand = view.player.length > 6 ? '… ' + view.player.slice(-6).map(face).join(' ') : view.tally
  const fields = {
    title: view.picker ? view.stage : view.eyebrow,
    rank: view.cursor ? face(view.cursor) : view.dealer ? face(view.dealer) : '',
    focus: view.picker ? view.field : view.headline + '    ' + view.subline,
    hand: view.playerLabel + '   ' + hand + '       ' + t.dealer + '   ' + (view.dealer ? face(view.dealer) : '—'),
    outcome: '',
    note: view.tenChance ? t.next + '    ' + view.tenChance + '    (10/J/Q/K)' : view.picker ? t.ten : view.basis,
    help: view.primary + '      ' + view.secondary,
    cardRole: view.picker ? (language === 'en' ? 'Selected' : '所選牌值') : t.dealer,
  }
  if (view.outcomes) {
    fields.outcome = t.outcomes[0] + '   ' + view.outcomes[0] + '          ' + t.outcomes[2] + '   ' + view.outcomes[2]
    fields.title += '    ' + view.oddsLabel
  } else if (view.awaitingOdds) fields.outcome = t.calculation + '…'
  else if (view.picker) fields.outcome = language === 'en' ? 'From 10     Up 9     Down A' : '由 10 開始     上掃 9     下掃 A'
  else fields.outcome = view.primary
  return fields
}

export type HudFields = ReturnType<typeof hudFields>
export type HudKey = keyof HudFields

interface NativeDisplay {
  page(fields: HudFields, rebuild: boolean): Promise<boolean>
  text(key: HudKey, value: string): Promise<boolean>
  picture(): Promise<boolean>
}

/** Text is usable as soon as the page is created. The one decorative image
 * has its own serial sender and never delays a ring action or a calculation. */
export function nativeHud(display: NativeDisplay) {
  let last: Partial<HudFields> = {}
  let created = false, stopped = false, sending = false
  let generation = 0, pictured = -1
  let timer: ReturnType<typeof setTimeout> | undefined

  function schedulePicture(delay = 0) {
    if (stopped || !created || sending || timer !== undefined || pictured === generation) return
    timer = setTimeout(async () => {
      timer = undefined
      sending = true
      const started = generation
      try { if (await display.picture()) pictured = started } catch { /* Text remains usable if the picture fails. */ }
      finally { sending = false; schedulePicture(started === generation ? 1500 : 0) }
    }, delay)
  }

  return {
    invalidate() { generation++; last = {} },
    stop() { stopped = true; clearTimeout(timer) },
    async paint(view: TableView, language: Language, rebuild: boolean) {
      const fields = hudFields(view, language)
      const started = generation
      if (!created || rebuild) {
        if (!await display.page(fields, rebuild)) return false
        created = true
        if (started === generation) last = fields
        generation++
      } else {
        for (const key of Object.keys(fields) as HudKey[]) {
          if (last[key] === fields[key]) continue
          if (!await display.text(key, fields[key])) return false
          if (generation === started) last[key] = fields[key]
        }
      }
      schedulePicture()
      return true
    },
  }
}
