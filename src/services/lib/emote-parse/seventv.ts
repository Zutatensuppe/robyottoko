import type { Emote } from './types'
import { isEmote, Provider } from './types'

const parseEmote = (obj: any): Emote | null => {
  const urls: Record<string, string> = {}
  const files: any[] = obj.data?.host?.files || []
  files.forEach((f: any) => {
    urls[f.name] = `${obj.data.host.url}/${f.name}`
  })
  const img = urls['4x.webp'] != undefined ? urls['4x.webp']
    : urls['2x.webp'] != undefined ? urls['2x.webp']
      : urls['1x.webp'] != undefined ? urls['1x.webp']
        : ''
  if (!img || !obj.name) {
    return null
  }
  return {
    code: obj.name,
    img,
    type: Provider.SEVENTV,
  }
}

const loadChannelEmotes = async (
  channelId: string,
): Promise<Emote[]> => {
  const res = await fetch(`https://7tv.io/v3/users/twitch/${channelId}`)
  const body = await res.json()
  if (body.status_code === 404) {
    return []
  }

  const emotes = body.emote_set?.emotes || []
  return Object.values(emotes).map(parseEmote).filter(isEmote)
}

// 7TV doesnt have global emote api endpoint anymore

export default {
  loadChannelEmotes,
}
