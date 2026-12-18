
export type Attribute = "str" | "int" | "cha" | "cre" | "vit";

export type GrowthType = "player" | "attribute";

// Default task XP ranges
export const TASK_XP = {
  easy: { min: 5, default: 10, max: 15 },
  growth: { min: 20, default: 25, max: 50 },
  epic: { min: 75, default: 100, max: 150 },
} as const;

// Convert XP to integer hundredths
function toCents(xp: number) {
  const cents = Math.round(xp * 100);

  if (xp < 0 || !Number.isSafeInteger(cents)) {
    throw new Error("Invalid XP");
  }

  return cents;
}

// Total XP required to reach a level
export function getRequiredTotalXp(
  level: number,
  type: GrowthType = "player"
) {
  if (!Number.isSafeInteger(level) || level < 1) {
    throw new Error("Invalid level");
  }

  const base = type === "player" ? 100 : 50;
  const step = type === "player" ? 50 : 25;
  const n = level - 1;

  return n * base + (step * n * (n - 1)) / 2;
}

// Calculate level and current progress
export function getLevelProgress(
  totalXp: number,
  type: GrowthType = "player"
) {
  const xp = toCents(totalXp) / 100;

  let low = 1;
  let high = 2;

  // Find the upper level boundary
  while (getRequiredTotalXp(high, type) <= xp) {
    high *= 2;
  }

  // Find the current level
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);

    if (getRequiredTotalXp(mid, type) <= xp) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const level = low;

  const currentLevelXp =
    getRequiredTotalXp(level, type);

  const nextLevelXp =
    getRequiredTotalXp(level + 1, type);

  const earnedXp =
    Math.round((xp - currentLevelXp) * 100) / 100;

  const requiredXp =
    nextLevelXp - currentLevelXp;

  return {
    level,
    totalXp: xp,
    earnedXp,
    requiredXp,
    remainingXp:
      Math.round((requiredXp - earnedXp) * 100) / 100,
    progress: (earnedXp / requiredXp) * 100,
  };
}

// Calculate daily soft cap
export function calculateAwardedXp(
  rawXp: number,
  dailyRawXp: number
) {
  const raw = toCents(rawXp);
  const daily = toCents(dailyRawXp);

  const full = Math.min(
    raw,
    Math.max(0, 20000 - daily)
  );

  const half = Math.min(
    raw - full,
    Math.max(0, 40000 - Math.max(daily, 20000))
  );

  const reduced = raw - full - half;

  return (
    Math.round(full + half * 0.5 + reduced * 0.2) / 100
  );
}

// Allocate XP to the five attributes
export function calculateTaskReward(
  rawXp: number,
  dailyRawXp: number,
  primary: Attribute,
  secondary?: Attribute
) {
  if (primary === secondary) {
    throw new Error("Attributes must be different");
  }

  const awardedXp = calculateAwardedXp(
    rawXp,
    dailyRawXp
  );

  const awardedCents = toCents(awardedXp);

  const attributeXp: Record<Attribute, number> = {
    str: 0,
    int: 0,
    cha: 0,
    cre: 0,
    vit: 0,
  };

  if (secondary) {
    const primaryCents = Math.round(awardedCents * 0.8);

    attributeXp[primary] = primaryCents / 100;
    attributeXp[secondary] =
      (awardedCents - primaryCents) / 100;
  } else {
    attributeXp[primary] = awardedXp;
  }

  return {
    rawXp,
    awardedXp,
    attributeXp,
  };
}
