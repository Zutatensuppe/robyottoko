<template>
  <div class="emote-wall">
    <img
      v-for="(emote, idx) in activeEmotes"
      :key="idx"
      :src="emote.url"
      class="emote"
      :style="{ top: `${emote.y}px`, left: `${emote.x}px`, width: emote.w + 'px', height: emote.h + 'px', transform: `rotate(${emote.rot}deg)` }"
    >
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type {
  GeneralModuleEmotesEventData,
  GeneralModuleWsEventData,
} from '../../../mod/modules/GeneralModuleCommon'
import type { WidgetApiData } from '../util'
import util from '../util'
import type WsClient from '../../WsClient'
import { getRandom } from '../../../common/fn'
import type { Emote, EmoteStage } from './emoteDisplayFns'
import { emoteDisplayFns } from './emoteDisplayFns'

import('./main.scss')

let ws: WsClient | null = null

const props = defineProps<{
  wdata: WidgetApiData,
}>()

const emotes = ref<Emote[]>([])

const activeEmotes = computed(() => {
  return emotes.value.filter(e => e.active)
})

const stage: EmoteStage = {
  get width() { return window.innerWidth },
  get height() { return window.innerHeight },
}

const raf = window.requestAnimationFrame

const frame = () => {
  // update all emotes
  for (const emote of emotes.value) {
    emote.update()
  }
  emotes.value = emotes.value.filter(e => !e.dead)

  // next frame
  raf(frame)
}

raf(frame)

const loadImage = async (url: string): Promise<HTMLImageElement> => {
  return new Promise<HTMLImageElement>((resolve) => {
    const img = new Image()
    img.onload = () => {
      resolve(img)
    }
    img.src = url
  })
}

onMounted(() => {
  ws = util.wsClient(props.wdata)
  ws.onMessage('init', (_data: GeneralModuleWsEventData) => {
    // pass
  })
  ws.onMessage('emotes', async (data: GeneralModuleEmotesEventData) => {
    const displayFn = getRandom(data.displayFn)
    const emoteFn = displayFn ? emoteDisplayFns[displayFn.fn] : undefined
    if (!emoteFn) {
      return
    }

    for (const emote of data.emotes) {
      const image = await loadImage(emote.url)
      emotes.value.push(emoteFn(image, displayFn.args, stage))
    }
  })
  ws.connect()
})

onUnmounted(() => {
  if (ws) {
    ws.disconnect()
  }
})
</script>
