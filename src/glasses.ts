import {
  CreateStartUpPageContainer, ImageContainerProperty, ImageRawDataUpdate,
  ImageRawDataUpdateResult, RebuildPageContainer, StartUpPageCreateResult, TextContainerProperty,
} from '@evenrealities/even_hub_sdk'
import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { face, nextRank } from './blackjack.ts'
import { copy } from './presentation.ts'
import type { Language, TableView } from './presentation.ts'
import { containerID, containerName } from './ring.ts'
import { grayPNG, packGrayTile } from './tile.ts'

const deckURL = new URL('./assets/deck.svg', import.meta.url).href
const deck = new Image()
deck.src = deckURL
const flyingCard = new Image()
flyingCard.src = new URL('./assets/flying-card.svg', import.meta.url).href
const artworkReady = Promise.all([deck.decode(), flyingCard.decode()])
const tiles = [[12, 4, 270, 129], [296, 4, 264, 129], [12, 138, 276, 144], [288, 138, 272, 144]] as const

function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

function drawTable(ctx: CanvasRenderingContext2D, view: TableView, language: Language) {
  const t = copy(language)
  const font = 'system-ui, "PingFang HK", "Noto Sans CJK TC", sans-serif'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 576, 288)
  function label(text: string, x: number, y: number, size: number, weight = 500, shade = 255, width?: number) {
    ctx.font = weight + ' ' + size + 'px ' + font
    ctx.fillStyle = 'rgb(' + [shade, shade, shade].join(',') + ')'
    ctx.fillText(text, x, y, width)
  }
  function rule(x: number, y: number, w: number) {
    ctx.fillStyle = '#777'
    ctx.fillRect(x, y, w, 1)
  }
  function card(rank: number, x: number, y: number, h: number, tilt = 0) {
    const col = (rank - 1) % 7, row = Math.floor((rank - 1) / 7)
    const w = h * 5 / 7
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(tilt)
    ctx.drawImage(deck, col * 100, row * 140, 100, 140, -w / 2, -h / 2, w, h)
    ctx.restore()
  }

  if (view.cursor) {
    label(view.stage, 18, 28, 19, 600, 220, 180)
    ctx.drawImage(flyingCard, 184, 7, 81, 42)
    label(view.field, 16, 85, 43, 700, 255, 260)
    label(t.choose, 18, 123, 21, 560, 216, 250)
    const up = nextRank(view.cursor, -1)
    const down = nextRank(view.cursor, 1)
    label('↑  ' + face(up), 303, 30, 20, 600, 220, 65)
    label(face(view.cursor), 301, 87, 49, 730, 255, 71)
    label('↓  ' + face(down), 303, 122, 20, 600, 220, 65)
    if (view.cursor === 10) {
      card(13, 374, 28, 91, -.15)
      card(12, 401, 23, 98, -.09)
      card(11, 430, 18, 104, -.04)
      card(10, 465, 8, 121, .04)
    } else card(view.cursor, 452, 7, 122)
  } else {
    label(view.eyebrow, 18, 27, 20, 580, 202, 258)
    label(view.headline, 15, 88, 49, 720, 255, 265)
    label(view.subline, 18, 125, 23, 540, 218, 103)
    if (view.tenChance) label(view.shortRule, 136, 125, 17, 510, 205, 138)
    const last = view.player.slice(-6)
    const step = Math.min(34, 115 / Math.max(1, last.length - 1))
    last.forEach((rank, i) => card(rank, 301 + i * step, 30, 94))
    if (view.dealer) card(view.dealer, 490, 30, 94)
    const ranks = (view.player.length > 6 ? '… ' : '') + last.map(face).join(' ')
    label(view.playerLabel + '  ' + ranks, 302, 22, 17, 550, 208, 174)
    label(t.dealer + '  ' + (view.dealer ? face(view.dealer) : ''), 489, 22, 17, 550, 208, 72)
  }
  rule(18, 140, 540)

  if (view.picker && !view.outcomes && !view.awaitingOdds) {
    label(view.playerLabel, 18, 168, 18, 550, 200, 110)
    label(view.tally, 18, 205, 30, 650, 255, 282)
    label(t.dealer, 320, 168, 18, 550, 200)
    label(view.dealer ? face(view.dealer) : '—', 320, 205, 30, 650)
  } else {
    for (const [x, index] of [[18, 0], [304, 2]]) {
      label(t.outcomes[index], x, 166, 19, 550, 200)
      label(view.outcomes?.[index] ?? '—', x, 210, 43, 680, 255, 240)
    }
  }

  if (view.tenChance) {
    label(t.next, 18, 239, 20, 600, 224, 184)
    label('10/J/Q/K', 216, 239, 18, 550, 203, 100)
    label(view.tenChance, 325, 239, 22, 690, 255, 94)
    if (!view.picker || view.outcomes || view.awaitingOdds) {
      label(view.awaitingOdds ? t.calculation : view.oddsLabel, 432, 239, 16, 540, 203, 120)
    }
  } else if (view.picker) {
    label(t.ten, 18, 239, 19, 550, 210, 450)
  } else {
    label(view.basis, 18, 239, 18, 520, 205, 368)
    label(view.oddsLabel, 402, 239, 17, 550, 200, 155)
  }
  rule(18, 251, 540)
  label(view.primary, 18, 277, 20, 650, 255, 276)
  label(view.secondary, 307, 277, 19, 510, 205, 251)
}

function page() {
  return {
    containerTotalNum: 5,
    textObject: [new TextContainerProperty({
      containerID, containerName, xPosition: 0, yPosition: 0, width: 576, height: 288,
      content: '', isEventCapture: 1, zOrderIndex: 0,
    })],
    imageObject: tiles.map(([xPosition, yPosition, width, height], i) => new ImageContainerProperty({
      containerID: i + 2, containerName: 'table' + i, xPosition, yPosition,
      width, height, zOrderIndex: i + 1,
    })),
  }
}

/** Keep the event target and geometry fixed throughout a hand. Send only tiles
 * that changed, one at a time, as required by the Even Hub image bridge. */
export function glassesTable(bridge: EvenAppBridge) {
  const sheet = canvas(576, 288)
  const ctx = sheet.getContext('2d', { willReadFrequently: true })!
  const sent: Uint8Array[] = []
  let created = false
  return {
    invalidate() { sent.length = 0 },
    async paint(view: TableView, language: Language, rebuild: boolean) {
      if (rebuild || !created) {
        const ok = rebuild ? await bridge.rebuildPageContainer(new RebuildPageContainer(page()))
          : await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page())) === StartUpPageCreateResult.success
        if (!ok) return false
        created = true
        sent.length = 0
      }
      await artworkReady
      drawTable(ctx, view, language)
      for (const [i, [x, y, width, height]] of tiles.entries()) {
        const pixels = ctx.getImageData(x, y, width, height)
        const rows = packGrayTile(pixels.data, width, height)
        if (sent[i] && rows.every((value, n) => value === sent[i][n])) continue
        let bytes: Uint8Array<ArrayBuffer>
        if (typeof CompressionStream === 'function') bytes = await grayPNG(rows, width, height)
        else {
          const tile = canvas(width, height)
          tile.getContext('2d')!.putImageData(pixels, 0, 0)
          const png = tile.toDataURL('image/png').split(',')[1]
          bytes = Uint8Array.from(atob(png), ch => ch.charCodeAt(0))
        }
        const result = await bridge.updateImageRawData(new ImageRawDataUpdate({
          containerID: i + 2, containerName: 'table' + i, imageData: bytes,
        }))
        if (result !== ImageRawDataUpdateResult.success) return false
        sent[i] = rows
      }
      return true
    },
  }
}
