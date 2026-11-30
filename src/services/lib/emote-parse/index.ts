import { logger, MINUTE } from './../../../common/fn'
import type { TwitchHelixClient } from '../../TwitchHelixClient'
import type { TwitchContext } from '../../twitch'
import { Provider } from './types'
import type { Emote, LoadedChannelAssets, RepEmote } from './types'
import bttv from './bttv'
import ffz from './ffz'
import seventv from './seventv'
import twitch, { twitchEmoteUrl } from './twitch'

const loadedAssets: Record<string, LoadedChannelAssets> = {}

const log = logger('emote-parse.ts')

/** waits for all sources, a failing source is logged and just contributes no emotes */
const settle = async (label: string, sources: Promise<Emote[]>[]): Promise<Emote[]> => {
  const results = await Promise.allSettled(sources)
  return results.flatMap((result) => {
    if (result.status === 'fulfilled') {
      return result.value
    }
    log.error({ message: `Failed to load emotes for ${label}`, error: result.reason })
    return []
  })
}

export const loadChannelEmotes = (
  channel: string,
  channelId: string,
  helixClient: TwitchHelixClient,
): Promise<Emote[]> => settle(channel, [
  twitch.loadChannelEmotes(channelId, helixClient),
  ffz.loadChannelEmotes(channel),
  bttv.loadChannelEmotes(channelId),
  seventv.loadChannelEmotes(channelId),
])

export const loadGlobalEmotes = (
  helixClient: TwitchHelixClient,
): Promise<Emote[]> => settle('global', [
  twitch.loadGlobalEmotes(helixClient),
  ffz.loadGlobalEmotes(),
  bttv.loadGlobalEmotes(),
  // 7TV global emotes are not loaded
])

function compareLength(a: { code: string }, b: { code: string }) {
  return b.code.length - a.code.length
}

async function loadConcurrent(
  channelId: string,
  channel: string,
  helixClient: TwitchHelixClient,
): Promise<LoadedChannelAssets> {
  const [channelEmotes, globalEmotes] = await Promise.all([
    loadChannelEmotes(channel, channelId, helixClient),
    loadGlobalEmotes(helixClient),
  ])
  return {
    lastLoadedTs: null,
    channel,
    channelId,
    // longest codes first, so that eg. 'KEKW' is detected before 'KEK'
    emotes: [...channelEmotes, ...globalEmotes].sort(compareLength),
  }
}

function compareEnd(a: { end: number }, b: { end: number }) {
  if (a.end < b.end) {
    return 1
  }
  if (a.end > b.end) {
    return -1
  }
  return 0
}

function escapeRegex(str: string): string {
  return str.replace(/[-[\]{}()*+!<=:?./\\^$|#\s,]/g, '\\$&')
}

function detectEmotesInMessage(msg: string, channel: string): Emote[] {
  const emotes: Emote[] = []
  const channelEmotes = loadedAssets[channel]?.emotes || []

  channelEmotes.forEach((ele) => {
    const escCode = escapeRegex(ele.code)
    const regex = new RegExp(`(^${escCode}(?=[^?!."_*+#'´\`\\/%&$€§=])|(?=[^?!."_*+#'´\`\\/%&$€§=])${escCode}$|\\s${escCode}(?=[^?!."_*+#'´\`\\/%&$€§=])|(?=[^?!."_*+#'´\`\\/%&$€§=])${escCode}\\s)`, 'm')
    let m = null
    do {
      m = msg.match(regex)
      msg = msg.replace(regex, '')
      if (m) {
        emotes.push(ele)
      }
    } while (m)
  })
  return emotes
}

function detectTwitchEmotes(message: string, userstate: TwitchContext | null): Emote[] {
  if (!userstate || userstate.emotes === null || typeof userstate.emotes === 'undefined') {
    return []
  }

  const repEmotes: RepEmote[] = []
  const userstateEmotes = userstate.emotes
  userstateEmotes.forEach((ranges, emoteId) => {
    ranges.forEach((range) => {
      const [start, end] = range.split('-').map(Number)
      repEmotes.push({
        start,
        end,
        rep: emoteId,
      })
    })
  })
  repEmotes.sort(compareEnd)

  const emotes: Emote[] = []
  repEmotes.forEach((ele) => {
    emotes.push({
      code: message.substring(ele.start, ele.end + 1),
      img: twitchEmoteUrl(ele.rep),
      type: Provider.TWITCH,
    })
    message = message.substring(0, ele.start) + message.substring(ele.end + 1, message.length)
  })
  return emotes
}

export const loadAssetsForChannel = async (
  channel: string,
  channelId: string,
  helixClient: TwitchHelixClient,
): Promise<void> => {
  if (!channel || !channelId) {
    return
  }

  const now = new Date().getTime()
  const lastLoadedTs = loadedAssets[channel]
    ? loadedAssets[channel].lastLoadedTs
    : null
  if (lastLoadedTs && (now - lastLoadedTs) < 10 * MINUTE) {
    return
  }

  loadedAssets[channel] = await loadConcurrent(channelId, channel, helixClient)
  loadedAssets[channel].lastLoadedTs = now
}

export const getTwitchEmotes = (
  message: string,
  userstate: TwitchContext | null,
  channel: string,
): Emote[] => {
  const emotes: Emote[] = []
  emotes.push(...detectTwitchEmotes(message, userstate))
  emotes.push(...detectEmotesInMessage(message, channel))
  return emotes
}
