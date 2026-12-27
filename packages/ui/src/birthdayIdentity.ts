import type { InjectionKey, Ref } from 'vue'

export interface BirthdayPortraitData { name: string; image: string | null }
export const BIRTHDAY_IDENTITIES: InjectionKey<Readonly<Ref<ReadonlyMap<string, BirthdayPortraitData> | undefined>>> = Symbol('birthday-identities')
