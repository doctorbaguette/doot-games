import { defaultPhotoRoyale, defineBlock, photoRoyaleConfigSchema, z, type PhotoRoyaleConfig } from '@doot-games/sdk'
import PhotoRoyaleHost from './PhotoRoyaleHost.vue'
import PhotoRoyalePresentation from './PhotoRoyalePresentation.vue'
import PhotoRoyalePlayer from './PhotoRoyalePlayer.vue'

const config = photoRoyaleConfigSchema.extend({ maxPoints: z.number().int().min(0).max(1_000_000).default(500) })
export type PhotoRoyaleContent = PhotoRoyaleConfig & { maxPoints: number }

export const photoRoyaleBlock = defineBlock<PhotoRoyaleContent, null>({
  kind: 'photo-royale', name: 'PHOTO ROYALE',
  contentSchema: config,
  defaultContent: () => ({ ...defaultPhotoRoyale(), maxPoints: 500 }),
  emptyInput: () => null,
  solo: true,
  HostDisplay: PhotoRoyaleHost,
  Presentation: PhotoRoyalePresentation,
  PlayerInput: PhotoRoyalePlayer,
})
