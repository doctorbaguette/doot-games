import { defaultRatingModeration, defaultRatingQuestion, type BoardStarRating } from '@doot-games/sdk'

export function emptyRatingFilm(): BoardStarRating['films'][number] {
  return { title: 'Neuer Film', year: null, rating: null, moderation: defaultRatingModeration() }
}

export function defaultStarRating(): BoardStarRating {
  return { title: 'STAR RATING', question: defaultRatingQuestion, timer: 20, films: [emptyRatingFilm()] }
}
