import { afterEach, describe, expect, it, vi } from 'vitest'
import { EmoteParser } from './EmoteParser'
import type { TwitchContext } from './twitch'
import type { TwitchHelixClient } from './TwitchHelixClient'

describe('src/services/EmoteParser.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('extractEmotes', () => {
    const context = (emotes: Map<string, string[]> | null = null): TwitchContext => {
       const ctx: TwitchContext = {
        userDisplayName: 'testuser',
        channelId: '',
        userId: '',
        userLoginName: 'testuser',
        isMod: false,
        isSubscriber: false,
        isVip: false,
      }
      if (emotes) {
        ctx.emotes = emotes
      }
      return ctx
    }

    const testCases: {
      name: string
      msgOriginal: string
      context: TwitchContext
      channel: string
      expected: { url: string }[]
    }[] = [
      {
        name: 'no emotes',
        msgOriginal: 'lalahdlfadofho  sadf ',
        context: context(),
        channel: '#robyottoko',
        expected: [],
      },
      {
        name: 'unicode emotes 1',
        msgOriginal: '👩‍⚕️',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f469-200d-2695-fe0f.svg' },
        ],
      },
      {
        name: 'unicode emotes 2',
        msgOriginal: ' 👨‍👩‍👧‍👦 ',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f468-200d-1f469-200d-1f467-200d-1f466.svg' },
        ],
      },
      {
        name: 'unicode emotes 2 alternative',
        msgOriginal: ' 👨👩👧👦 ',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f468.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f469.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f467.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f466.svg' },
        ],
      },
      {
        name: 'unicode emotes 3',
        msgOriginal: '👨‍🦲',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f468-200d-1f9b2.svg' },
        ],
      },
      {
        name: 'unicode emotes 3 alternative',
        msgOriginal: '👨🦲',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f468.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f9b2.svg' },
        ],
      },
      {
        name: 'unicode emotes 4',
        msgOriginal: ' 🙇‍♀️ ',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f647-200d-2640-fe0f.svg' },
        ],
      },
      {
        name: 'unicode emotes 4 alternative',
        msgOriginal: ' 🙇♀️ ',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f647.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/2640.svg' },
        ],
      },
      {
        name: 'unicode emotes 5',
        msgOriginal: '🍀🍀🐸',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f340.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f340.svg' },
          { url: 'https://cdn.betterttv.net/assets/emoji/1f438.svg' },
        ],
      },
      {
        name: 'pride flag',
        msgOriginal: '🏳️‍🌈',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f3f3-fe0f-200d-1f308.svg' },
        ],
      },
      {
        name: 'trans flag',
        msgOriginal: '🏳️‍⚧️',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f3f3-fe0f-200d-26a7-fe0f.svg' },
        ],
      },
      {
        name: 'ukraine flag',
        msgOriginal: '🇺🇦',
        context: context(),
        channel: '#robyottoko',
        expected: [
          { url: 'https://cdn.betterttv.net/assets/emoji/1f1fa-1f1e6.svg' },
        ],
      },
      {
        name: 'twitch emotes',
        msgOriginal: 'blub bla bla',
        context: context(new Map(Object.entries({
          emotesv2_6087b156a30f4741a1d96acdc39e1905: [ '0-9', '10-19' ],
        }))),
        channel: '#robyottoko',
        expected: [
          { url: 'https://static-cdn.jtvnw.net/emoticons/v2/emotesv2_6087b156a30f4741a1d96acdc39e1905/default/dark/3.0' },
          { url: 'https://static-cdn.jtvnw.net/emoticons/v2/emotesv2_6087b156a30f4741a1d96acdc39e1905/default/dark/3.0' },
        ],
      },
    ]

    testCases.forEach(({ name, msgOriginal, context, channel, expected }) => it(name, () => {
      const emoteParser = new EmoteParser()
      const actual = emoteParser.extractEmotes(msgOriginal, context, channel)
      expect(actual).toStrictEqual(expected)
    }))
  })

  describe('loadAssetsForChannel', () => {
    it('loads ffz emotes when channel is provided as twitch url', async () => {
      const ffzResponse = {
        sets: {
          1: {
            emoticons: [
              {
                name: 'YuuBooty',
                urls: {
                  1: '//cdn.example/yuu-1x.png',
                  2: '//cdn.example/yuu-2x.png',
                  4: 'https://cdn.example/yuu-4x.png',
                },
              },
            ],
          },
        },
      }

      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        if (url === 'https://api.frankerfacez.com/v1/room/stoneeo') {
          return { json: async () => ffzResponse }
        }
        if (url === 'https://api.frankerfacez.com/v1/set/global') {
          return { json: async () => ({ sets: {} }) }
        }
        if (url === 'https://api.betterttv.net/3/cached/users/twitch/123') {
          return { json: async () => ({ channelEmotes: [], sharedEmotes: [] }) }
        }
        if (url === 'https://api.betterttv.net/3/cached/emotes/global') {
          return { json: async () => [] }
        }
        if (url === 'https://7tv.io/v3/users/twitch/123') {
          return { json: async () => ({ status_code: 404 }) }
        }
        return { json: async () => ({}) }
      }))

      const helixClient = {
        getChannelEmotes: vi.fn().mockResolvedValue({ data: [] }),
        getGlobalEmotes: vi.fn().mockResolvedValue({ data: [] }),
      } as unknown as TwitchHelixClient

      const emoteParser = new EmoteParser()
      await emoteParser.loadAssetsForChannel('https://www.twitch.tv/stoneeo', '123', helixClient)

      expect(
        emoteParser.extractEmotes(
          'YuuBooty YuuBooty YuuBooty',
          null,
          'https://www.twitch.tv/stoneeo',
        ),
      ).toStrictEqual([
        { url: 'https://cdn.example/yuu-4x.png' },
        { url: 'https://cdn.example/yuu-4x.png' },
        { url: 'https://cdn.example/yuu-4x.png' },
      ])
    })
  })
})
