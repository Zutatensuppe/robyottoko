import { afterEach, describe, expect, it, vi } from 'vitest'
import type Cache from './Cache'
import type { TwitchHelixClient } from './TwitchHelixClient'
import {
  loadChannelEmotePreviewProviders,
  loadGlobalEmotePreviewProviders,
} from './EmotePreview'

const twitchUrl = (id: string) => `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/3.0`

const sevenTvEmote = (id: string, name: string) => ({
  name,
  data: { host: { url: `//cdn.7tv.app/emote/${id}`, files: [{ name: '1x.webp' }, { name: '2x.webp' }] } },
})

const stubFetch = (responses: Record<string, any>) => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = responses[url]
    if (body instanceof Error) {
      throw body
    }
    return { json: async () => body ?? {} }
  }))
}

describe('src/services/EmotePreview.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads channel emotes with names, grouped by provider', async () => {
    stubFetch({
      'https://api.frankerfacez.com/v1/room/stoneeo': {
        sets: { 1: { emoticons: [{ name: 'YuuBooty', urls: { 2: '//cdn.frankerfacez.com/emote/577608/2' } }] } },
      },
      'https://api.betterttv.net/3/cached/users/twitch/123': {
        channelEmotes: [{ id: 'abc', code: 'catJAM' }],
        sharedEmotes: [{ id: 'def', code: 'monkaS' }],
      },
      'https://7tv.io/v3/users/twitch/123': { emote_set: { emotes: [sevenTvEmote('xyz', 'peepoHey')] } },
    })
    const helixClient = {
      getUserIdByNameCached: vi.fn().mockResolvedValue('123'),
      getChannelEmotes: vi.fn().mockResolvedValue({ data: [{ id: '25', name: 'Kappa' }] }),
    } as unknown as TwitchHelixClient

    const providers = await loadChannelEmotePreviewProviders('stoneeo', helixClient, {} as Cache)

    expect(providers).toStrictEqual({
      twitch: [{ url: twitchUrl('25'), name: 'Kappa' }],
      ffz: [{ url: 'https://cdn.frankerfacez.com/emote/577608/2', name: 'YuuBooty' }],
      bttv: [
        { url: 'https://cdn.betterttv.net/emote/abc/3x', name: 'catJAM' },
        { url: 'https://cdn.betterttv.net/emote/def/3x', name: 'monkaS' },
      ],
      seventv: [{ url: '//cdn.7tv.app/emote/xyz/2x.webp', name: 'peepoHey' }],
    })
  })

  it('keeps working when one provider fails', async () => {
    stubFetch({
      'https://api.frankerfacez.com/v1/room/stoneeo': { status: 404 },
      'https://api.betterttv.net/3/cached/users/twitch/123': new Error('bttv is down'),
      'https://7tv.io/v3/users/twitch/123': { status_code: 404 },
    })
    const helixClient = {
      getUserIdByNameCached: vi.fn().mockResolvedValue('123'),
      getChannelEmotes: vi.fn().mockResolvedValue({ data: [{ id: '25', name: 'Kappa' }] }),
    } as unknown as TwitchHelixClient

    const providers = await loadChannelEmotePreviewProviders('stoneeo', helixClient, {} as Cache)

    expect(providers).toStrictEqual({
      twitch: [{ url: twitchUrl('25'), name: 'Kappa' }],
      ffz: [],
      bttv: [],
      seventv: [],
    })
  })

  it('returns no emotes for an unknown channel', async () => {
    const helixClient = {
      getUserIdByNameCached: vi.fn().mockResolvedValue(''),
    } as unknown as TwitchHelixClient

    const providers = await loadChannelEmotePreviewProviders('nope', helixClient, {} as Cache)

    expect(providers).toStrictEqual({ twitch: [], ffz: [], bttv: [], seventv: [] })
  })

  it('loads global emotes', async () => {
    stubFetch({
      'https://api.frankerfacez.com/v1/set/global': {
        sets: { 3: { emoticons: [{ name: 'LilZ', urls: { 1: 'https://cdn.frankerfacez.com/emote/28136/1' } }] } },
      },
      'https://api.betterttv.net/3/cached/emotes/global': [{ id: 'ghi', code: 'FeelsGoodMan' }],
    })
    const helixClient = {
      getGlobalEmotes: vi.fn().mockResolvedValue({ data: [{ id: '425618', name: 'LUL' }] }),
    } as unknown as TwitchHelixClient

    const providers = await loadGlobalEmotePreviewProviders(helixClient)

    expect(providers).toStrictEqual({
      twitch: [{ url: twitchUrl('425618'), name: 'LUL' }],
      ffz: [{ url: 'https://cdn.frankerfacez.com/emote/28136/1', name: 'LilZ' }],
      bttv: [{ url: 'https://cdn.betterttv.net/emote/ghi/3x', name: 'FeelsGoodMan' }],
      seventv: [],
    })
  })
})
