import {
  CreateStartUpPageContainer, ImageContainerProperty, ImageRawDataUpdate, ImageRawDataUpdateResult,
  RebuildPageContainer, StartUpPageCreateResult, TextContainerProperty, TextContainerUpgrade,
} from '@evenrealities/even_hub_sdk'
import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { nativeHud } from './hud.ts'
import type { HudFields, HudKey } from './hud.ts'
import { containerID, containerName } from './ring.ts'
import cardPNG from './assets/hud-card.png?inline'

const regions = {
  title:    { id: containerID, name: containerName, x: 18, y: 9, w: 415, h: 34 },
  rank:     { id: 2, name: 'rank',    x: 496, y: 16, w: 45, h: 32 },
  focus:    { id: 3, name: 'focus',   x: 16, y: 53, w: 391, h: 45 },
  hand:     { id: 4, name: 'hand',    x: 18, y: 116, w: 542, h: 35 },
  outcome:  { id: 5, name: 'outcome', x: 16, y: 157, w: 544, h: 45 },
  note:     { id: 6, name: 'note',    x: 18, y: 211, w: 542, h: 35 },
  help:     { id: 7, name: 'help',    x: 18, y: 253, w: 542, h: 34 },
  cardRole: { id: 8, name: 'cardrole',x: 443, y: 90, w: 119, h: 28 },
} satisfies Record<HudKey, { id: number; name: string; x: number; y: number; w: number; h: number }>

const artID = 9, artName = 'cardart'
const cardBytes = Uint8Array.from(atob(cardPNG.slice(cardPNG.indexOf(',') + 1)), ch => ch.charCodeAt(0))

function page(fields: HudFields) {
  const textObject = (Object.keys(regions) as HudKey[]).map(key => {
    const region = regions[key]
    const bordered = key === 'focus' || key === 'outcome'
    return new TextContainerProperty({
      containerID: region.id, containerName: region.name, xPosition: region.x, yPosition: region.y,
      width: region.w, height: region.h, content: fields[key], isEventCapture: key === 'title' ? 1 : 0,
      zOrderIndex: region.id, borderWidth: bordered ? 1 : 0, borderColor: 9,
      borderRadius: 5, paddingLength: bordered ? 5 : 0,
    })
  })
  return {
    containerTotalNum: textObject.length + 1, textObject,
    imageObject: [new ImageContainerProperty({
      containerID: artID, containerName: artName, xPosition: 442, yPosition: 7,
      width: 112, height: 82, zOrderIndex: 0,
    })],
  }
}

export function glassesTable(bridge: EvenAppBridge) {
  return nativeHud({
    async page(fields, rebuild) {
      return rebuild ? bridge.rebuildPageContainer(new RebuildPageContainer(page(fields)))
        : await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page(fields))) === StartUpPageCreateResult.success
    },
    text(key, content) {
      const { id, name } = regions[key]
      return bridge.textContainerUpgrade(new TextContainerUpgrade({ containerID: id, containerName: name, content }))
    },
    async picture() {
      const result = await bridge.updateImageRawData(new ImageRawDataUpdate({ containerID: artID, containerName: artName, imageData: cardBytes }))
      return result === ImageRawDataUpdateResult.success
    },
  })
}
