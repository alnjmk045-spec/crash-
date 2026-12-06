import { boostMultiplierFor } from '@/lib/boosts';

/**
 * Orders a candidate list the way the trending rail does: views then likes,
 * with a live profile boost multiplying the author's score. A boost can only
 * reorder videos that are already visible; it never adds one.
 */
export async function rankTrending<T extends { authorId: string; viewCount: number; likeCount: number }>(
  videos: T[],
  take: number
): Promise<T[]> {
  if (videos.length === 0) return [];
  let weights = new Map<string, number>();
  try {
    weights = await boostMultiplierFor(Array.from(new Set(videos.map((v) => v.authorId))));
  } catch {
    weights = new Map();
  }
  const score = (v: T) => (v.viewCount + 1 + v.likeCount * 3) * (weights.get(v.authorId) ?? 1);
  return [...videos].sort((a, b) => score(b) - score(a)).slice(0, take);
}
