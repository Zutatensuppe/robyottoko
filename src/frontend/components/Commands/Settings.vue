<template>
  <div>
    <table
      ref="table"
      class="table is-striped"
    >
      <tbody>
        <tr>
          <td><code>settings.volume</code></td>
          <td>
            <VolumeSlider
              v-model="val.volume"
              class="pr-5"
              @update:modelValue="sendSettings"
            />
          </td>
          <td>Base volume for all media playing from commands</td>
        </tr>
        <tr>
          <td><code>settings.emotes.displayFn</code></td>
          <td>
            <EmoteDisplayFnEditor
              v-model="val.emotes.displayFn"
              @update:modelValue="sendSettings"
            />
          </td>
          <td>
            When someone writes an emote in the chat, it will show up on the
            emote wall. <br>
            The functions added here define how the emotes move/behave on
            the emote wall. There needs to be at least one function added
            in order for emotes to display. <br>
            <i>Note:</i> Emote Wall effects on commands have separate settings,
            so whatever is setup here doesn't affect those.
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import type { GeneralModuleSettings } from '../../../mod/modules/GeneralModuleCommon'
import VolumeSlider from '../VolumeSlider.vue'
import EmoteDisplayFnEditor from './EmoteDisplayFnEditor.vue'

const props = defineProps<{
  modelValue: GeneralModuleSettings
}>()

const val = ref<GeneralModuleSettings>(JSON.parse(JSON.stringify(props.modelValue)))

const emit = defineEmits<{
  (e: 'update:modelValue', val: GeneralModuleSettings): void
}>()

watch(() => props.modelValue, (value: GeneralModuleSettings) => {
  val.value = JSON.parse(JSON.stringify(value))
})

const sendSettings = (): void => {
  console.log('send settings...')
  emit('update:modelValue', val.value)
}
</script>
