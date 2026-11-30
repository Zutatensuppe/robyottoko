<template>
  <div class="emotes-effect">
    <table>
      <tr>
        <th>Display Functions:</th>
        <td>
          <EmoteDisplayFnEditor
            v-model="val.data.displayFn"
            :emote-urls="selectedUrls"
          />
        </td>
      </tr>
      <tr>
        <th>Emotes:</th>
        <td>
          <div class="p-2 has-background-white-bis">
            <div class="is-flex is-align-items-center is-size-7 mb-1">
              <span class="mr-2">Selected</span>
              <span
                class="tag is-rounded"
                :class="{ 'is-info': val.data.emotes.length }"
              >{{ val.data.emotes.length }}</span>
              <a
                v-if="val.data.emotes.length"
                class="ml-auto has-text-grey"
                @click="val.data.emotes = []"
              ><i class="fa fa-trash-o mr-1" />remove all</a>
            </div>
            <div class="emote-selection-list is-flex is-flex-wrap-wrap is-align-items-center">
              <img
                v-for="(emote, idx) in val.data.emotes"
                :key="idx"
                :src="emote.url"
                class="is-clickable"
                alt=""
                title="Click to remove"
                @click="removeEmote(idx)"
              >
              <span
                v-if="!val.data.emotes.length"
                class="has-text-grey is-size-7"
              >No emotes added yet. Pick some below or add them by text.</span>
            </div>
            <div class="field has-addons mt-2 mb-0">
              <div class="control is-expanded">
                <StringInput
                  v-model="emotesInput"
                  placeholder="Enter emotes here, e.g. Kappa"
                  @keydown.enter="addExtractedEmotes"
                />
              </div>
              <div class="control">
                <StringInput
                  v-model="emotesChannelInput"
                  placeholder="(Optional) channel"
                  @keydown.enter="addExtractedEmotes"
                />
              </div>
              <div class="control">
                <button
                  class="button is-small"
                  :disabled="!emotesInput.trim()"
                  @click="addExtractedEmotes"
                >
                  <i class="fa fa-plus mr-1" /> Add emotes
                </button>
              </div>
            </div>
          </div>

          <EmotePicker
            class="mt-3"
            :selected-urls="selectedUrls"
            @add="addEmote"
            @remove="removeOneEmote"
          />
        </td>
      </tr>
    </table>
  </div>
</template>
<script setup lang="ts">
import type { EmotesEffectData } from '../../../../types'
import { computed, ref, watch } from 'vue'
import api from '../../../_api'
import StringInput from '../../StringInput.vue'
import EmoteDisplayFnEditor from '../EmoteDisplayFnEditor.vue'
import EmotePicker from './EmotePicker.vue'
import { useToast } from 'vue-toastification'

const props = defineProps<{
  modelValue: EmotesEffectData,
}>()

const toast = useToast()

const val = ref<EmotesEffectData>(props.modelValue)

const emit = defineEmits<{
  (e: 'update:modelValue', val: EmotesEffectData): void
}>()

const selectedUrls = computed<string[]>(() => val.value.data.emotes.map(emote => emote.url))

const removeEmote = (idx: number): void => {
  val.value.data.emotes = val.value.data.emotes.filter((_value, index) => index !== idx)
}

const addEmote = (url: string): void => {
  val.value.data.emotes.push({ url })
}

const removeOneEmote = (url: string): void => {
  const idx = val.value.data.emotes.map(emote => emote.url).lastIndexOf(url)
  if (idx >= 0) {
    removeEmote(idx)
  }
}

const emotesInput = ref<string>('')
const emotesChannelInput = ref<string>('')

const addExtractedEmotes = async (): Promise<void> => {
  if (!emotesInput.value.trim()) {
    return
  }
  const res = await api.getExtractedEmotes(emotesInput.value, emotesChannelInput.value)
  if (res.status !== 200) {
    toast.error('Error extracting emotes.')
    return
  }
  try {
    const json = await res.json()
    if (json.length === 0) {
      toast.error('No emotes could be extracted.')
    } else {
      val.value.data.emotes.push(...json)
      emotesInput.value = ''
    }
  } catch (e) {
    toast.error('Error extracting emotes.')
    return
  }
}

watch(val, (newValue: EmotesEffectData) => {
  emit('update:modelValue', newValue)
}, { deep: true })
</script>

<style lang="scss">
// the command editor modal sizes itself by its content:
// take the space the preview + picker need, as far as the screen allows
.emotes-effect {
  min-width: min(880px, calc(100vw - 160px));

  > table {
    width: 100%;

    > tr > th {
      width: 1%;
      padding-right: .75rem;
      white-space: nowrap;
      vertical-align: top;
    }
  }
}

.emote-selection-list {
  gap: 4px;
  min-height: 32px;

  img {
    width: 32px;
    height: 32px;
    object-fit: contain;

    &:hover { opacity: .5; }
  }
}
</style>
