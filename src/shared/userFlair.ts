/** Maximum user-flair text length accepted by Reddit. */
export const REDDIT_USER_FLAIR_TEXT_LIMIT = 64;

/**
 * Append a Kolorly achievement without discarding a member's existing flair.
 * Returns null when the combined value would exceed Reddit's flair text limit.
 */
export function appendAchievementFlair(existingText: string | undefined, achievement: string): string | null {
  const existing = existingText?.trim() ?? "";
  const normalizedAchievement = achievement.trim();
  if (!normalizedAchievement) return null;

  const parts = existing.split(" • ").map((part) => part.trim()).filter(Boolean);
  if (parts.includes(normalizedAchievement)) return existing;

  const combined = [existing, normalizedAchievement].filter(Boolean).join(" • ");
  return combined.length <= REDDIT_USER_FLAIR_TEXT_LIMIT ? combined : null;
}
