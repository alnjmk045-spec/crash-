/**
 * Point values. Kept in a dependency-free module so client components can show
 * the same numbers the server awards (the main points module pulls in Prisma).
 */
export const POINTS_RULES = {
  VIDEO_WATCHED: 2,
  SIGNUP_BONUS: 50,
  DAILY_LOGIN: 5,
  VIDEO_PUBLISHED: 20,
  VIDEO_LIKE_RECEIVED: 1,
  COMMENT_RECEIVED: 1,
  GAME_COMPLETED: 10,
  DAILY_CHALLENGE: 25,
  MAX_DAILY_GAME_POINTS: 150,
  MAX_DAILY_WATCH_POINTS: 400
} as const;
