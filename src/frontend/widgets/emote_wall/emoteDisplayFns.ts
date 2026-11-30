import { EMOTE_DISPLAY_FN } from '../../../mod/modules/GeneralModuleCommon'
import { getRandom, getRandomFloat, getRandomInt } from '../../../common/fn'

/**
 * Movement logic for the emote wall display functions.
 *
 * Shared between the emote wall widget (stage = browser window) and the
 * display function preview in the command editor (stage = virtual 1920x1080),
 * so the preview always shows exactly what the overlay does.
 * Every `update()` call advances the emote by one frame (~60 fps).
 */

export interface EmoteStage {
  readonly width: number
  readonly height: number
}

export interface EmoteImage {
  src: string
  width: number
  height: number
}

export interface Emote {
  url: string
  x: number
  y: number
  h: number
  w: number
  rot: number
  active: boolean
  dead: boolean
  update: () => void
}

export type EmoteFn = (img: EmoteImage, args: string[], stage: EmoteStage) => Emote

export const DEFAULT_EMOTE_SIZE = 64

interface Point {
  x: number
  y: number
}

const bezier = (t: number, p0: Point, p1: Point, p2: Point, p3: Point): Point => {
  const cX = 3 * (p1.x - p0.x),
    bX = 3 * (p2.x - p1.x) - cX,
    aX = p3.x - p0.x - cX - bX

  const cY = 3 * (p1.y - p0.y),
    bY = 3 * (p2.y - p1.y) - cY,
    aY = p3.y - p0.y - cY - bY

  const x = (aX * Math.pow(t, 3)) + (bX * Math.pow(t, 2)) + (cX * t) + p0.x
  const y = (aY * Math.pow(t, 3)) + (bY * Math.pow(t, 2)) + (cY * t) + p0.y

  return { x: x, y: y }
}

const easeInOutSine = (x: number): number => {
  return -(Math.cos(Math.PI * x) - 1) / 2
}

const TO_LEFT = -1
const TO_RIGHT = 1
const TO_UP = -1
const TO_DOWN = 1
const BACKWARD = -1
const FORWARD = 1

const randomX = (stage: EmoteStage): number => getRandomInt(0, stage.width)
const randomY = (stage: EmoteStage): number => getRandomInt(0, stage.height)
const centerX = (stage: EmoteStage): number => stage.width / 2
const centerY = (stage: EmoteStage): number => stage.height / 2
const floor = (stage: EmoteStage): number => stage.height
const right = (stage: EmoteStage): number => stage.width

const isOffScreenLeft = (emote: Emote): boolean => emote.x + emote.w <= 0
const isOffScreenRight = (emote: Emote, stage: EmoteStage): boolean => emote.x > stage.width
const isOffScreenTop = (emote: Emote): boolean => emote.y + emote.h <= 0
const isOffScreenBottom = (emote: Emote, stage: EmoteStage): boolean => emote.y > stage.height
const isOffScreen = (emote: Emote, stage: EmoteStage): boolean => isOffScreenLeft(emote)
  || isOffScreenRight(emote, stage)
  || isOffScreenTop(emote)
  || isOffScreenBottom(emote, stage)
const isAtCeiling = (emote: Emote): boolean => emote.y <= 0
const isAtFloor = (emote: Emote, stage: EmoteStage): boolean => emote.y + emote.h >= floor(stage)

const randomBezierEmote: EmoteFn = (img, _args, stage) => {
  const p0 = { x: randomX(stage), y: randomY(stage) }
  const p1 = { x: randomX(stage), y: randomY(stage) }
  const p2 = { x: randomX(stage), y: randomY(stage) }
  const p3 = { x: randomX(stage), y: randomY(stage) }

  const delayTicks = getRandomInt(0, 50)
  let tick = 0
  let t = 0

  const emoteW = DEFAULT_EMOTE_SIZE
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: -emoteW,
    y: -emoteH,
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: true,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      t += .005
      const p = bezier(easeInOutSine(t), p0, p1, p2, p3)
      this.x = p.x
      this.y = p.y
      this.w = easeInOutSine(t) * emoteW
      this.h = easeInOutSine(t) * emoteH

      if (t >= 2) {
        this.dead = true
      }
    },
  }
}

const bouncyEmote: EmoteFn = (img, _args, stage) => {
  const from = getRandom(['right', 'left'])

  const vx = getRandomFloat(2, 4) * (from === 'right' ? TO_LEFT : TO_RIGHT)
  let vy = -10
  const gravity = 0.1
  const bounce = 0.7
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: (from === 'right' ? right(stage) : 0) - emoteW / 2,
    y: randomY(stage) - emoteH / 2,
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.x += vx
      this.y += vy
      vy += gravity
      if (isOffScreenLeft(this) || isOffScreenRight(this, stage)) {
        this.dead = true
      }
      if (isAtCeiling(this)) {
        this.y = 0
        vy = 5
      }
      if (isAtFloor(this, stage)) {
        this.y = floor(stage) - this.h
        vy *= -bounce
      }
    },
  }
}

const rainEmote: EmoteFn = (img, _args, stage) => {
  let vy = getRandomFloat(4, 8)
  const minVelocityY = vy
  const size = getRandomInt(-20, 20)
  const gravity = 0.1 + (size / 50)
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE + size
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: randomX(stage) - emoteW / 2,
    y: 0 - (emoteH / 2),
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.y += vy
      vy += gravity
      vy = Math.max(minVelocityY, vy)
      if (isOffScreenBottom(this, stage)) {
        this.dead = true
      }
    },
  }
}

const balloonEmote: EmoteFn = (img, _args, stage) => {
  const size = getRandomInt(-10, 10)
  const vyUp = -5 + size / 5
  const vyVertical = vyUp / 2
  let vx = 0
  let vy = vyUp
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE + size
  const emoteH = img.height * emoteW / img.width
  return {
    url: img.src,
    x: randomX(stage) - emoteW / 2,
    y: floor(stage) - (emoteH / 2),
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.y += vy
      this.x += vx
      if (tick % 20 === 0 && getRandomFloat(0, 1) < .4) {
        if (vx === 0) {
          vx = getRandomInt(-1, 1)
          vy = Math.min(vyVertical, vy)
        } else {
          vx = 0
          vy += .1
        }
      }
      if (isOffScreenTop(this)) {
        this.dead = true
      }
    },
  }
}

const floatingSpaceEmote: EmoteFn = (img, _args, stage) => {
  const vx = getRandomFloat(.5, 2) * getRandom([TO_LEFT, TO_RIGHT])
  const vy = getRandomFloat(.5, 2) * getRandom([TO_UP, TO_DOWN])
  const rotDir = getRandomFloat(1, 3) * getRandom([BACKWARD, FORWARD])
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: centerX(stage) - emoteW / 2,
    y: centerY(stage) - emoteH / 2,
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.rot += rotDir
      this.x += vx
      this.y += vy
      if (isOffScreen(this, stage)) {
        this.dead = true
      }
    },
  }
}

const explodeEmote: EmoteFn = (img, _args, stage) => {
  const vx = getRandomFloat(.5, 4) * getRandom([TO_LEFT, TO_RIGHT])
  const vy = getRandomFloat(.5, 4) * getRandom([TO_UP, TO_DOWN])
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: centerX(stage) - emoteW / 2,
    y: centerY(stage) - emoteH / 2,
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.x += vx
      this.y += vy
      if (isOffScreen(this, stage)) {
        this.dead = true
      }
    },
  }
}

const fountainEmote: EmoteFn = (img, _args, stage) => {
  const vx = getRandomFloat(.5, 4) * getRandom([TO_LEFT, TO_RIGHT])
  let vy = getRandomFloat(-15, -10)
  const gravity = 0.1
  const bounce = 0.7
  const delayTicks = getRandomInt(0, 50)
  let tick = 0

  const emoteW = DEFAULT_EMOTE_SIZE
  const emoteH = img.height * emoteW / img.width

  return {
    url: img.src,
    x: centerX(stage) - emoteW / 2,
    y: floor(stage) - emoteH,
    w: emoteW,
    h: emoteH,
    rot: 0,
    active: false,
    dead: false,
    update: function () {
      tick++
      if (tick < delayTicks) {
        return
      }
      this.active = true
      this.x += vx
      this.y += vy
      vy += gravity
      if (isOffScreenLeft(this) || isOffScreenRight(this, stage)) {
        this.dead = true
      }
      if (isAtCeiling(this)) {
        this.y = 0
        vy = -vy
      }
      if (isAtFloor(this, stage)) {
        this.y = floor(stage) - this.h
        vy *= -bounce
      }
    },
  }
}

export const emoteDisplayFns: Record<EMOTE_DISPLAY_FN, EmoteFn> = {
  [EMOTE_DISPLAY_FN.BALLOON]: balloonEmote,
  [EMOTE_DISPLAY_FN.BOUNCY]: bouncyEmote,
  [EMOTE_DISPLAY_FN.EXPLODE]: explodeEmote,
  [EMOTE_DISPLAY_FN.FLOATING_SPACE]: floatingSpaceEmote,
  [EMOTE_DISPLAY_FN.FOUNTAIN]: fountainEmote,
  [EMOTE_DISPLAY_FN.RAIN]: rainEmote,
  [EMOTE_DISPLAY_FN.RANDOM_BEZIER]: randomBezierEmote,
}
