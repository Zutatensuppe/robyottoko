import type { Emote } from './types'
import { isEmote, Provider } from './types'

const parseEmote = (obj: any): Emote | null => {
  const img = obj.urls[4] != undefined ? obj.urls[4]
    : obj.urls[2] != undefined ? obj.urls[2]
      : obj.urls[1]
  if (!obj.name) {
    return null
  }
  const imgUrl = `${img || ''}`
  if (!imgUrl) {
    return null
  }
  return {
    code: obj.name,
    img: imgUrl.startsWith('//') ? `https:${imgUrl}` : imgUrl,
    type: Provider.FFZ,
  }
}

let globalFfzEmotesBody: any | null
const fetchGlobalEmotes = async () => {
  if (!globalFfzEmotesBody) {
    const res = await fetch(`https://api.frankerfacez.com/v1/set/global`)
    globalFfzEmotesBody = await res.json()
  }
  return globalFfzEmotesBody
}

const parseBody = (body: any): Emote[] => {
  if (body.status === 404) {
    return []
  }
  return Object.values(body.sets)
    .flatMap((emoteSet: any) => Object.values(emoteSet.emoticons).map(parseEmote))
    .filter(isEmote)
}

const loadGlobalEmotes = async (): Promise<Emote[]> => {
  const body = await fetchGlobalEmotes()
  return parseBody(body)
}

const loadChannelEmotes = async (
  channel: string,
): Promise<Emote[]> => {
  const res = await fetch(`https://api.frankerfacez.com/v1/room/${channel}`)
  const body = await res.json()
  return parseBody(body)
}

export default {
  loadChannelEmotes,
  loadGlobalEmotes,
}
