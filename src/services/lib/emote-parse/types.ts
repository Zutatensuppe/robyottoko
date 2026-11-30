export enum Provider {
  BTTV = 'bttv',
  FFZ = 'ffz',
  SEVENTV = '7tv',
  TWITCH = 'twitch',
}

export interface RepEmote {
  start: number
  end: number
  rep: string
}

export interface Emote {
  code: string
  img: string
  type: Provider
}

export const isEmote = (emote: Emote | null): emote is Emote => emote !== null

export interface LoadedChannelAssets {
  lastLoadedTs: null | number
  channel: string
  channelId: string
  emotes: Emote[]
}
