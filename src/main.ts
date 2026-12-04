import { OsEventTypeList, waitForEvenAppBridge } from '@evenrealities/even_hub_sdk'
import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { createController, readGesture } from './ring.ts'
import { newHand } from './coach.ts'
import type { Frame } from './coach.ts'
import { glassesTable } from './glasses.ts'
import { tableView } from './presentation.ts'
import type { Language } from './presentation.ts'
import { companionTable } from './companion.ts'
import './style.css'

declare global { interface Window { __cardOddsCoachUnsubscribe?: () => void } }
window.__cardOddsCoachUnsubscribe?.()
const languageKey = 'card-odds-coach.language'
let language: Language = 'zh-HK'
try { if (localStorage.getItem(languageKey) === 'en') language = 'en' } catch { /* Storage is optional. */ }
let last: Frame = { screen: newHand().screen }
let status: 'phoneReady' | 'local' | 'retry' = 'local'
let bridge: EvenAppBridge | undefined
let glasses: ReturnType<typeof glassesTable> | undefined
let disposed = false
let connecting = false
let unsubscribe: (() => void) | undefined

const bindings = new AbortController()
const phone = companionTable(gesture => controller.input(gesture), value => {
  if (value === language) return
  language = value
  try { localStorage.setItem(languageKey, value) } catch { /* Keep the in-session setting. */ }
  showPhone()
  controller.refresh()
}, bindings.signal)

function showPhone() { phone(tableView(last, language), language, status) }

async function paint(frame: Frame, rebuild = false) {
  if (glasses) {
    if (!await glasses.paint(tableView(frame, language), language, rebuild)) return false
    status = 'phoneReady'
  }
  last = frame
  showPhone()
  return true
}

const controller = createController({
  create: frame => paint(frame), update: frame => paint(frame), rebuild: frame => paint(frame, true),
  exit: async () => bridge ? bridge.shutDownPageContainer(1) : true,
  status: online => { status = online ? 'phoneReady' : 'retry'; showPhone() },
})
controller.start()

function connect() {
  const host = (window as Window & { flutter_inappwebview?: { callHandler?: unknown } }).flutter_inappwebview
  if (connecting || bridge || typeof host?.callHandler !== 'function') return
  connecting = true
  void waitForEvenAppBridge().then(native => {
    if (disposed) return
    bridge = native
    glasses = glassesTable(native)
    unsubscribe = native.onEvenHubEvent(event => {
      if (event.sysEvent?.eventType === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
        glasses?.invalidate(); controller.refresh(); return
      }
      const gesture = readGesture(event)
      if (gesture) controller.input(gesture)
    })
    controller.refresh()
  }).catch(() => { status = 'retry'; showPhone() }).finally(() => { connecting = false })
}
window.addEventListener('flutterInAppWebViewPlatformReady', connect)
connect()

function dispose() {
  disposed = true
  bindings.abort()
  controller.stop()
  glasses?.stop()
  unsubscribe?.()
  window.removeEventListener('flutterInAppWebViewPlatformReady', connect)
  window.removeEventListener('beforeunload', dispose)
}
window.__cardOddsCoachUnsubscribe = dispose
window.addEventListener('beforeunload', dispose)
