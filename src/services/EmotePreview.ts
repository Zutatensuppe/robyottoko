import type { EmotePreviewProvider, EmotePreviewProviders } from '../mod/modules/GeneralModuleCommon'
import { emptyEmotePreviewProviders } from '../mod/modules/GeneralModuleCommon'
import type { TwitchHelixClient } from './TwitchHelixClient'
import type Cache from './Cache'
import { loadChannelEmotes, loadGlobalEmotes } from './lib/emote-parse'
import type { Emote } from './lib/emote-parse/types'
import { Provider } from './lib/emote-parse/types'

const previewProvider: Record<Provider, EmotePreviewProvider> = {
  [Provider.TWITCH]: 'twitch',
  [Provider.FFZ]: 'ffz',
  [Provider.BTTV]: 'bttv',
  [Provider.SEVENTV]: 'seventv',
}

const groupByProvider = (emotes: Emote[]): EmotePreviewProviders => {
  const providers = emptyEmotePreviewProviders()
  emotes.forEach((emote) => {
    providers[previewProvider[emote.type]].push({ url: emote.img, name: emote.code })
  })
  return providers
}

export const loadChannelEmotePreviewProviders = async (
  channelName: string,
  helixClient: TwitchHelixClient | null,
  cache: Cache,
): Promise<EmotePreviewProviders> => {
  const channelId = helixClient && channelName
    ? await helixClient.getUserIdByNameCached(channelName, cache)
    : null
  return helixClient && channelId
    ? groupByProvider(await loadChannelEmotes(channelName, channelId, helixClient))
    : emptyEmotePreviewProviders()
}

export const loadGlobalEmotePreviewProviders = async (
  helixClient: TwitchHelixClient | null,
): Promise<EmotePreviewProviders> => {
  return helixClient
    ? groupByProvider(await loadGlobalEmotes(helixClient))
    : emptyEmotePreviewProviders()
}
