<template>
  <div class="emote-picker">
    <aside class="emote-picker-side is-flex is-flex-direction-column has-background-white-bis">
      <form
        class="field has-addons p-2 mb-0"
        @submit.prevent="addChannel"
      >
        <div class="control is-expanded">
          <input
            v-model="newChannel"
            class="input is-small"
            type="text"
            placeholder="Channel or twitch.tv/…"
          >
        </div>
        <div class="control">
          <button
            class="button is-small"
            type="submit"
            title="Show emotes from channel"
            :disabled="!newChannel.trim()"
          >
            <i class="fa fa-plus" />
          </button>
        </div>
      </form>
      <ul class="emote-picker-channels is-flex-grow-1">
        <li
          v-for="ch in channels"
          :key="ch.key"
          class="is-flex is-align-items-center px-2 py-1"
          :class="{ 'has-text-grey-light': !ch.visible || (q && views[ch.key].count === 0) }"
          @click="jumpTo(ch)"
        >
          <span
            class="icon is-small is-clickable mr-1"
            :title="ch.visible ? 'Hide' : 'Show'"
            @click.stop="ch.visible = !ch.visible"
          ><i
            class="fa"
            :class="ch.visible ? 'fa-eye' : 'fa-eye-slash'"
          /></span>
          <span class="emote-picker-ellipsis is-flex-grow-1">{{ ch.label }}</span>
          <i
            v-if="ch.status === 'loading'"
            class="fa fa-circle-o-notch fa-spin"
          />
          <i
            v-else-if="ch.status === 'error'"
            class="fa fa-exclamation-triangle has-text-danger"
            title="Could not load emotes"
          />
          <span
            v-else
            class="tag is-rounded is-small"
            :class="{ 'is-info': q && views[ch.key].count > 0 }"
          >{{ views[ch.key].count }}</span>
          <button
            v-if="ch.key !== GLOBAL"
            class="delete is-small ml-1"
            title="Remove channel"
            @click.stop="removeChannel(ch)"
          />
        </li>
      </ul>
    </aside>

    <div class="emote-picker-content is-flex is-flex-direction-column">
      <div class="emote-picker-filter is-flex is-align-items-center p-2 has-background-white-bis">
        <div class="control has-icons-left has-icons-right is-flex-grow-1">
          <input
            v-model="query"
            class="input is-small"
            type="text"
            placeholder="Filter emotes…"
            @keydown.esc.stop="query = ''"
          >
          <span class="icon is-small is-left"><i class="fa fa-search" /></span>
          <span
            v-if="query"
            class="icon is-small is-right is-clickable"
            title="Clear filter (Esc)"
            @click="query = ''"
          ><i class="fa fa-times-circle" /></span>
        </div>
      </div>

      <div
        ref="mainEl"
        class="emote-picker-main is-relative is-flex-grow-1 p-2"
      >
        <p
          v-if="!channels.some(ch => ch.visible)"
          class="has-text-grey has-text-centered py-6"
        >
          All channels are hidden.
        </p>
        <template
          v-for="ch in channels"
          :key="ch.key"
        >
          <section
            v-if="ch.visible"
            :id="boxId(ch)"
            class="emote-picker-box mb-2"
          >
            <header class="is-flex is-align-items-flex-end px-2 pt-1">
              <strong class="pb-1">{{ ch.label }}</strong>
              <span
                v-if="q"
                class="ml-auto pb-1 is-size-7 has-text-grey"
              >{{ views[ch.key].count }} found</span>
              <div
                v-else-if="views[ch.key].tabs.length"
                class="tabs is-small"
              >
                <ul>
                  <li
                    v-for="provider in views[ch.key].tabs"
                    :key="provider"
                    :class="{ 'is-active': provider === views[ch.key].active }"
                  >
                    <a @click.prevent="ch.active = provider">
                      {{ providerLabel[provider] }}&nbsp;<span class="has-text-grey-light">{{ ch.providers[provider].length }}</span>
                    </a>
                  </li>
                </ul>
              </div>
            </header>

            <div
              v-if="ch.status !== 'ok' || !views[ch.key].grid.length"
              class="p-3 is-size-7 has-text-grey"
            >
              <template v-if="ch.status === 'loading'">
                <i class="fa fa-circle-o-notch fa-spin mr-1" /> Loading…
              </template>
              <template v-else-if="ch.status === 'error'">
                <span class="has-text-danger mr-2">Could not load emotes.</span>
                <button
                  class="button is-small"
                  @click="loadChannel(ch)"
                >
                  Retry
                </button>
              </template>
              <template v-else-if="q">
                No matches for “{{ query.trim() }}”.
              </template>
              <template v-else>
                No emotes found.
              </template>
            </div>
            <div
              v-else
              class="emote-picker-grid"
            >
              <button
                v-for="emote in views[ch.key].grid"
                :key="emote.provider + emote.url"
                class="emote-picker-emote"
                :class="{ 'is-selected': selectedCount[emote.url] }"
                :title="`${emote.name} (${providerLabel[emote.provider]})${selectedCount[emote.url] ? ' – right click removes one' : ''}`"
                @click="emit('add', emote.url)"
                @contextmenu.prevent="emit('remove', emote.url)"
              >
                <img
                  :src="emote.url"
                  :alt="emote.name"
                  loading="lazy"
                  decoding="async"
                >
                <span
                  v-if="selectedCount[emote.url]"
                  class="tag is-info is-rounded emote-picker-badge"
                >{{ selectedCount[emote.url] }}</span>
              </button>
            </div>
          </section>
        </template>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { sanitizeTwitchChannel } from '../../../../common/fn'
import type {
  EmotePreviewEmote,
  EmotePreviewProvider,
  EmotePreviewProviders,
  EmotePreviewResponseData,
} from '../../../../mod/modules/GeneralModuleCommon'
import { emotePreviewProviders, emptyEmotePreviewProviders } from '../../../../mod/modules/GeneralModuleCommon'
import api from '../../../_api'

const GLOBAL = 'global'
const STORAGE_KEY = 'emotePicker.channels'

const providerLabel: Record<EmotePreviewProvider, string> = { twitch: 'Twitch', ffz: 'FFZ', bttv: 'BTTV', seventv: '7TV' }

interface PickerChannel {
  key: string
  label: string
  status: 'loading' | 'ok' | 'error'
  providers: EmotePreviewProviders
  active: EmotePreviewProvider | null
  visible: boolean
  loadId: number
}

const props = defineProps<{
  selectedUrls: string[]
}>()

const emit = defineEmits<{
  (e: 'add', url: string): void
  (e: 'remove', url: string): void
}>()

const makeChannel = (key: string, visible: boolean = true): PickerChannel => reactive({
  key,
  label: key === GLOBAL ? 'Global' : key,
  status: 'loading',
  providers: emptyEmotePreviewProviders(),
  active: null,
  visible,
  loadId: 0,
}) as PickerChannel

const loadStoredChannels = (): PickerChannel[] => {
  let result: PickerChannel[] = []
  try {
    const stored: { key: string, visible: boolean }[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    result = stored.filter(entry => entry?.key).map(entry => makeChannel(entry.key, entry.visible))
  } catch (_e) {
    // storage is only a convenience, ignore broken data
  }
  return result.some(ch => ch.key === GLOBAL) ? result : [makeChannel(GLOBAL), ...result]
}

const channels = ref<PickerChannel[]>(loadStoredChannels())
const query = ref<string>('')
const q = computed<string>(() => query.value.trim().toLowerCase())
const newChannel = ref<string>('')
const mainEl = ref<HTMLElement | null>(null)

const matches = (emote: EmotePreviewEmote): boolean => emote.name.toLowerCase().includes(q.value)

const viewOf = (ch: PickerChannel) => {
  const tabs = emotePreviewProviders.filter(provider => ch.providers[provider].length > 0)
  const active = ch.active && tabs.includes(ch.active) ? ch.active : tabs[0] || null
  const emotesOf = (provider: EmotePreviewProvider) => ch.providers[provider]
    .filter(matches)
    .map(emote => ({ ...emote, provider }))
  // while filtering, search all providers, otherwise show the open tab
  const grid = q.value ? tabs.flatMap(emotesOf) : (active ? emotesOf(active) : [])
  const count = q.value ? grid.length : tabs.reduce((sum, provider) => sum + ch.providers[provider].length, 0)
  return { tabs, active, grid, count }
}

const views = computed(() => Object.fromEntries(channels.value.map(ch => [ch.key, viewOf(ch)] as const)))

const selectedCount = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {}
  props.selectedUrls.forEach((url) => { counts[url] = (counts[url] || 0) + 1 })
  return counts
})

const boxId = (ch: PickerChannel): string => `emote-picker-${ch.key}`

const loadChannel = async (ch: PickerChannel): Promise<void> => {
  const loadId = ++ch.loadId
  ch.status = 'loading'
  let json: EmotePreviewResponseData | null = null
  try {
    const res = ch.key === GLOBAL ? await api.getGeneralGlobalEmotes() : await api.getGeneralChannelEmotes(ch.key)
    json = res.status === 200 ? await res.json() : null
  } catch (_e) {
    // network error or no json (eg. logged out), shown as error state
  }
  if (loadId === ch.loadId) {
    ch.providers = { ...emptyEmotePreviewProviders(), ...json?.providers }
    ch.status = json ? 'ok' : 'error'
  }
}

const jumpTo = async (ch: PickerChannel): Promise<void> => {
  ch.visible = true
  await nextTick()
  const box = document.getElementById(boxId(ch))
  if (box && mainEl.value) {
    mainEl.value.scrollTop = box.offsetTop - 8
  }
}

const addChannel = (): void => {
  const key = sanitizeTwitchChannel(newChannel.value)
  newChannel.value = ''
  if (!key) {
    return
  }
  const existing = channels.value.find(ch => ch.key === key)
  if (existing) {
    jumpTo(existing)
    return
  }
  const ch = makeChannel(key)
  // newest channels on top, in the list and in the emote area
  channels.value.unshift(ch)
  loadChannel(ch)
  jumpTo(ch)
}

const removeChannel = (ch: PickerChannel): void => {
  channels.value = channels.value.filter(c => c !== ch)
}

watch(() => channels.value.map(ch => ({ key: ch.key, visible: ch.visible })), (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch (_e) {
    // storage is only a convenience
  }
}, { deep: true })

onMounted(() => channels.value.forEach(ch => loadChannel(ch)))
</script>
<style lang="scss">
@import "bulma/sass/utilities/derived-variables";

.emote-picker {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  height: 470px;
  border: 1px solid $border;
  border-radius: $radius;
  overflow: hidden;
}

// let the inner lists scroll instead of growing the picker
.emote-picker-side,
.emote-picker-content,
.emote-picker-main,
.emote-picker-channels {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
}

.emote-picker-side { border-right: 1px solid $border-light; }
.emote-picker-channels li { cursor: pointer; }

.emote-picker-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.emote-picker-box {
  border: 1px solid $border-light;
  border-radius: $radius;

  .tabs { margin: 0 0 -1px auto; }
}

// fixed height, so switching tabs doesn't move the layout
.emote-picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, 40px);
  gap: 2px;
  align-content: start;
  height: 176px;
  padding: .4rem;
  overflow-y: auto;
}

.emote-picker-emote {
  position: relative;
  width: 40px;
  height: 40px;
  padding: 4px;
  border: 0;
  border-radius: $radius;
  background: none;
  cursor: pointer;

  &:hover { background: $white-ter; }
  &.is-selected { background: $info-light; }

  img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
}

.emote-picker-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  height: 1.4em;
  padding: 0 .4em;
  font-size: 9px;
}
</style>
