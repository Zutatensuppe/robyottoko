import { describe, expect, it } from 'vitest'
import { possibleEmoteDisplayFunctions } from '../../../mod/modules/GeneralModuleCommon'
import { DEFAULT_EMOTE_SIZE, emoteDisplayFns } from './emoteDisplayFns'

const stage = { width: 1920, height: 1080 }
const img = { src: 'https://example.com/emote.png', width: 112, height: 56 }

describe('src/frontend/widgets/emote_wall/emoteDisplayFns.ts', () => {
  it('has an implementation for every selectable display function', () => {
    for (const fn of possibleEmoteDisplayFunctions) {
      expect(typeof emoteDisplayFns[fn]).toBe('function')
    }
  })

  it.each(possibleEmoteDisplayFunctions)('%s emotes become active and eventually die', (fn) => {
    // random based, so try a few times
    for (let run = 0; run < 20; run++) {
      const emote = emoteDisplayFns[fn](img, [], stage)
      expect(emote.url).toBe(img.src)
      let wasActive = false
      let ticks = 0
      while (!emote.dead && ticks < 60 * 60) {
        emote.update()
        wasActive = wasActive || emote.active
        ticks++
      }
      expect(wasActive).toBe(true)
      expect(emote.dead).toBe(true)
    }
  })

  it('keeps the image aspect ratio', () => {
    const emote = emoteDisplayFns.explode(img, [], stage)
    expect(emote.w).toBe(DEFAULT_EMOTE_SIZE)
    expect(emote.h).toBe(DEFAULT_EMOTE_SIZE / 2)
  })
})
