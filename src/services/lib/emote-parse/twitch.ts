import type { TwitchHelixClient } from '../../TwitchHelixClient'
import type { TwitchHelixChannelEmotesResponseData, TwitchHelixGlobalEmotesResponseData } from '../../TwitchHelixClient'
import type { Emote } from './types'
import { isEmote, Provider } from './types'

/** animated (if available) emote image, same url as in chat */
export const twitchEmoteUrl = (id: string): string => `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/3.0`

const parseEmote = (obj: any): Emote | null => {
  if (!obj.id || !obj.name) {
    return null
  }
  return {
    code: obj.name,
    img: twitchEmoteUrl(obj.id),
    type: Provider.TWITCH,
  }
}

const loadChannelEmotes = async (
  channelId: string,
  helixClient: TwitchHelixClient,
): Promise<Emote[]> => {
  const body = await helixClient.getChannelEmotes(channelId)
  return parseBody(body)
}

let globalTwitchEmotesBody: TwitchHelixGlobalEmotesResponseData | null
async function fetchGlobalEmotes(helixClient: TwitchHelixClient) {
  if (!globalTwitchEmotesBody) {
    globalTwitchEmotesBody = await helixClient.getGlobalEmotes()
  }
  return globalTwitchEmotesBody
}

const loadGlobalEmotes = async (
  helixClient: TwitchHelixClient,
): Promise<Emote[]> => {
  const body = await fetchGlobalEmotes(helixClient)
  return parseBody(body)
}

const parseBody = (
  body: TwitchHelixChannelEmotesResponseData | TwitchHelixGlobalEmotesResponseData | null,
): Emote[] => {
  if (body && body.data) {
    return Object.values(body.data).map(parseEmote).filter(isEmote)
  } else {
    throw new Error('Invalid response body')
  }
}

export default {
  loadChannelEmotes,
  loadGlobalEmotes,
}
