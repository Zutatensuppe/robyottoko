import { getRandom } from '../../../common/fn'
import type { EMOTE_DISPLAY_FN } from '../../../mod/modules/GeneralModuleCommon'
import type { Emote, EmoteImage, EmoteStage } from '../../widgets/emote_wall/emoteDisplayFns'
import { emoteDisplayFns } from '../../widgets/emote_wall/emoteDisplayFns'

/**
 * Small canvas simulation of the emote wall, used to preview display functions.
 *
 * Runs the same movement code as the emote wall widget on a virtual 1920x1080
 * stage (typical browser source size) and draws it scaled down, so speed and
 * emote size relative to the stream are realistic.
 */

const STAGE: EmoteStage = { width: 1920, height: 1080 }
const STEP_MS = 1000 / 60 // the widget advances emotes once per animation frame
const PAUSE_BETWEEN_BURSTS_MS = 700
const MAX_BURST_MS = 30000
const PLACEHOLDER_COUNT = 12
const MAX_EMOTES = 80

interface Sprite {
  image: EmoteImage
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
}

export interface EmoteDisplayFnPreview {
  /** play a burst of the given function (or a random one) right now */
  play: (fn?: EMOTE_DISPLAY_FN) => void
  /** only play the given function until unpinned (null) */
  pin: (fn: EMOTE_DISPLAY_FN | null) => void
  destroy: () => void
}

const placeholderSprite = (idx: number): Sprite => ({
  image: { src: '', width: 1, height: 1 },
  draw: (ctx, w, h) => {
    // a simple smiley, color varies per emote
    const r = Math.min(w, h) / 2
    ctx.fillStyle = `hsl(${(idx * 47 + 40) % 360}, 70%, 62%)`
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = ctx.strokeStyle = 'rgba(0, 0, 0, .65)'
    ctx.beginPath()
    ctx.arc(-r * .35, -r * .2, r * .14, 0, Math.PI * 2)
    ctx.arc(r * .35, -r * .2, r * .14, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = Math.max(1, r * .13)
    ctx.beginPath()
    ctx.arc(0, r * .05, r * .45, Math.PI * .2, Math.PI * .8)
    ctx.stroke()
  },
})

const imageCache = new Map<string, HTMLImageElement>()

const imageSprite = (url: string, idx: number): Sprite => {
  const img = imageCache.get(url) || Object.assign(new Image(), { src: url })
  imageCache.set(url, img)
  if (!img.complete || !img.naturalWidth) {
    // not loaded (yet): use a placeholder, the next burst will use the image
    return placeholderSprite(idx)
  }
  return {
    image: { src: url, width: img.naturalWidth, height: img.naturalHeight },
    draw: (ctx, w, h) => ctx.drawImage(img, -w / 2, -h / 2, w, h),
  }
}

export const createEmoteDisplayFnPreview = (
  canvas: HTMLCanvasElement,
  options: {
    /** display functions to pick from (one random function per burst, like the widget) */
    getDisplayFns: () => EMOTE_DISPLAY_FN[]
    /** emote urls to animate. if empty, placeholder emotes are used */
    getEmoteUrls: () => string[]
    /** called whenever a new burst starts */
    onPlay: (fn: EMOTE_DISPLAY_FN | null) => void
  },
): EmoteDisplayFnPreview => {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  let particles: { emote: Emote, sprite: Sprite }[] = []
  let pinned: EMOTE_DISPLAY_FN | null = null
  let burstStartedAt = 0
  let pauseUntil = 0
  let accumulated = 0
  let lastFrameAt = performance.now()
  let rafId = 0
  let visible = true

  const spawn = (fn?: EMOTE_DISPLAY_FN): void => {
    const displayFns = options.getDisplayFns()
    const name = fn || pinned || (displayFns.length ? getRandom(displayFns) : null)
    const urls = options.getEmoteUrls().slice(0, MAX_EMOTES)
    const sprites = urls.length
      ? urls.map(imageSprite)
      : Array.from({ length: PLACEHOLDER_COUNT }, (_v, idx) => placeholderSprite(idx))
    particles = name ? sprites.map(sprite => ({ emote: emoteDisplayFns[name](sprite.image, [], STAGE), sprite })) : []
    pauseUntil = 0
    burstStartedAt = performance.now()
    options.onPlay(name)
  }

  const draw = (): void => {
    const scale = canvas.width / STAGE.width
    ctx.fillStyle = '#161a23'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // hint of a stream layout (chat + webcam), so the emote size is easier to judge
    ctx.fillStyle = 'rgba(255, 255, 255, .04)'
    ctx.fillRect(58 * scale, 86 * scale, 346 * scale, 907 * scale)
    ctx.fillRect(1421 * scale, 43 * scale, 442 * scale, 259 * scale)
    for (const { emote, sprite } of particles) {
      if (emote.active) {
        ctx.save()
        ctx.translate((emote.x + emote.w / 2) * scale, (emote.y + emote.h / 2) * scale)
        ctx.rotate(emote.rot * Math.PI / 180)
        sprite.draw(ctx, emote.w * scale, emote.h * scale)
        ctx.restore()
      }
    }
  }

  const frame = (now: number): void => {
    rafId = requestAnimationFrame(frame)
    const elapsed = Math.min(Math.max(now - lastFrameAt, 0), 250)
    lastFrameAt = now
    if (!visible) {
      return
    }
    for (accumulated += elapsed; accumulated >= STEP_MS; accumulated -= STEP_MS) {
      particles.forEach(p => p.emote.update())
      particles = particles.filter(p => !p.emote.dead)
    }
    if (!particles.length || now - burstStartedAt > MAX_BURST_MS) {
      pauseUntil = pauseUntil || now + PAUSE_BETWEEN_BURSTS_MS
      if (now >= pauseUntil) {
        spawn()
      }
    }
    draw()
  }

  // keep the canvas sharp when its size changes
  const resizeObserver = new ResizeObserver(() => {
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientWidth * STAGE.height / STAGE.width * dpr)
  })
  resizeObserver.observe(canvas)
  // don't burn cpu while the preview is scrolled out of view
  const intersectionObserver = new IntersectionObserver((entries) => {
    visible = entries.some(entry => entry.isIntersecting)
  })
  intersectionObserver.observe(canvas)
  rafId = requestAnimationFrame(frame)

  return {
    play: (fn?: EMOTE_DISPLAY_FN) => spawn(fn),
    pin: (fn: EMOTE_DISPLAY_FN | null) => {
      pinned = fn
      if (fn) {
        spawn(fn)
      }
    },
    destroy: () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
    },
  }
}
