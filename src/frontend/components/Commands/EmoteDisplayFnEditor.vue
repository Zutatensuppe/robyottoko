<template>
  <div class="emote-fx">
    <div
      class="is-clickable"
      title="Click to replay"
      @click="preview?.play()"
    >
      <canvas ref="canvas" />
    </div>

    <div class="emote-fx-side is-flex is-flex-direction-column has-background-white-bis">
      <ul class="emote-fx-fns is-flex-grow-1 py-1">
        <li
          v-for="(displayFn, idx) in modelValue"
          :key="idx"
          class="is-flex is-align-items-center is-size-7 is-clickable px-2 py-1"
          :class="{ 'has-background-info-light': current === displayFn.fn }"
          title="Hover to preview only this function, click to replay"
          @mouseenter="pin(displayFn.fn)"
          @mouseleave="pin(null)"
          @click="preview?.play(displayFn.fn)"
        >
          <span class="is-flex-grow-1">{{ displayFn.fn }}</span>
          <button
            class="delete is-small"
            title="Remove"
            @click.stop="remove(idx)"
          />
        </li>
      </ul>

      <div
        class="dropdown is-block p-2"
        :class="{ 'is-active': menuOpen }"
        @click.stop
      >
        <button
          class="button is-small is-fullwidth"
          title="Add display function"
          @click="menuOpen = !menuOpen"
        >
          <i class="fa fa-plus" />
        </button>
        <div
          class="dropdown-menu"
          @mouseleave="pin(null)"
        >
          <div class="dropdown-content">
            <p class="dropdown-item has-text-grey is-size-7">
              Hover to preview
            </p>
            <a
              v-for="fn in possibleEmoteDisplayFunctions"
              :key="fn"
              class="dropdown-item is-size-7"
              @mouseenter="pin(fn)"
              @click="add(fn)"
            >
              {{ fn }}
              <span
                v-if="countOf(fn)"
                class="tag is-rounded is-info is-light ml-1"
                title="Already added. Adding it again makes it more likely to be picked."
              >{{ countOf(fn) }}×</span>
            </a>
          </div>
        </div>
      </div>
    </div>

    <div class="emote-fx-caption is-flex is-align-items-center is-size-7 px-2 py-1 has-background-white-bis">
      <b class="mr-1">{{ current || 'No display function added yet' }}</b>
      <span
        v-if="pinned"
        class="has-text-grey"
      >· preview</span>
      <span
        v-else-if="modelValue.length > 1"
        class="has-text-grey"
        title="Each time the emotes are shown, one of the functions is picked randomly"
      >· random of {{ modelValue.length }}</span>
      <label
        v-if="emoteUrls"
        class="checkbox ml-auto"
        :class="{ 'has-text-grey-light': !emoteUrls.length }"
        :title="emoteUrls.length ? 'Use the selected emotes in the preview' : 'Select some emotes first'"
      >
        <input
          v-model="useEmotes"
          type="checkbox"
          :disabled="!emoteUrls.length"
        > real emotes
      </label>
    </div>
  </div>
</template>
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EMOTE_DISPLAY_FN, EmoteDisplayFn } from '../../../mod/modules/GeneralModuleCommon'
import { possibleEmoteDisplayFunctions } from '../../../mod/modules/GeneralModuleCommon'
import type { EmoteDisplayFnPreview } from './emoteDisplayFnPreview'
import { createEmoteDisplayFnPreview } from './emoteDisplayFnPreview'

const props = defineProps<{
  modelValue: EmoteDisplayFn[],
  /** if given, the preview can show these emotes instead of placeholders */
  emoteUrls?: string[],
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: EmoteDisplayFn[]): void
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const current = ref<EMOTE_DISPLAY_FN | null>(null)
const pinned = ref<boolean>(false)
const menuOpen = ref<boolean>(false)
const useEmotes = ref<boolean>(!!props.emoteUrls?.length)

let preview: EmoteDisplayFnPreview | null = null

const countOf = (fn: EMOTE_DISPLAY_FN): number => props.modelValue.filter(displayFn => displayFn.fn === fn).length

const pin = (fn: EMOTE_DISPLAY_FN | null): void => {
  pinned.value = !!fn
  preview?.pin(fn)
}

const add = (fn: EMOTE_DISPLAY_FN): void => {
  emit('update:modelValue', [...props.modelValue, { fn, args: [] }])
  closeMenu()
  preview?.play(fn)
}

const remove = async (idx: number): Promise<void> => {
  const removedFn = props.modelValue[idx]?.fn
  emit('update:modelValue', props.modelValue.filter((_value, index) => index !== idx))
  pin(null)
  if (removedFn === current.value) {
    await nextTick() // wait for the updated list from the parent
    preview?.play()
  }
}

const closeMenu = (): void => {
  if (menuOpen.value) {
    menuOpen.value = false
    pin(null)
  }
}

const onKeydown = (ev: KeyboardEvent): void => {
  if (ev.key === 'Escape') {
    closeMenu()
  }
}

// switch to the real emotes as soon as there are some
watch(() => !!props.emoteUrls?.length, (hasEmotes) => { useEmotes.value = hasEmotes })
watch(useEmotes, () => preview?.play())

onMounted(() => {
  preview = createEmoteDisplayFnPreview(canvas.value as HTMLCanvasElement, {
    getDisplayFns: () => props.modelValue.map(displayFn => displayFn.fn),
    getEmoteUrls: () => (useEmotes.value && props.emoteUrls) || [],
    onPlay: (fn) => { current.value = fn },
  })
  window.addEventListener('click', closeMenu)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  preview?.destroy()
  window.removeEventListener('click', closeMenu)
  window.removeEventListener('keydown', onKeydown)
})
</script>
<style lang="scss">
@import "bulma/sass/utilities/derived-variables";

// intentionally small: the preview only gives a feeling for the movement
.emote-fx {
  display: grid;
  grid-template-columns: 256px 180px;
  width: max-content;
  border: 1px solid $border;
  border-radius: $radius;

  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
  }
}

.emote-fx-side {
  min-height: 0;
  border-left: 1px solid $border-light;
}

// the list scrolls, the canvas defines the height
.emote-fx-fns {
  flex-basis: 0;
  min-height: 0;
  overflow-y: auto;
}

.emote-fx-caption {
  grid-column: 1 / -1;
  border-top: 1px solid $border-light;
}

// the global darkmode inverts everything, revert it for the canvas (like for images)
html.darkmode .emote-fx canvas {
  filter: invert(100%) hue-rotate(180deg) brightness(105%) contrast(105%);
}
</style>
