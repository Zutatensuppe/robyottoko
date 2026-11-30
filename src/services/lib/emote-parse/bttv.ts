import type { Emote } from './types'
import { isEmote, Provider } from './types'

const parseEmote = (obj: any): Emote | null => {
  if (!obj.code) {
    return null
  }
  return {
    code: obj.code,
    img: `https://cdn.betterttv.net/emote/${obj.id}/3x`,
    type: Provider.BTTV,
  }
}

let globalBttvEmotesBody: any | null
async function fetchGlobalEmotes() {
  if (!globalBttvEmotesBody) {
    const res = await fetch(`https://api.betterttv.net/3/cached/emotes/global`)
    globalBttvEmotesBody = await res.json()
  }
  return globalBttvEmotesBody
}

const loadChannelEmotes = async (
  channelId: string,
): Promise<Emote[]> => {
  const res = await fetch(`https://api.betterttv.net/3/cached/users/twitch/${channelId}`)
  const body = await res.json()
  if (body.message === 'user not found') {
    return []
  }

  return [
    ...Object.values(body.channelEmotes).map(parseEmote),
    ...Object.values(body.sharedEmotes).map(parseEmote),
  ].filter(isEmote)
}

const loadGlobalEmotes = async (): Promise<Emote[]> => {
  const body = await fetchGlobalEmotes()
  return Object.values(body).map(parseEmote).filter(isEmote)
}

export default {
  loadChannelEmotes,
  loadGlobalEmotes,
}
