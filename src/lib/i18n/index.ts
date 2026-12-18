export type Language = "zh" | "en";

export function getLanguage(value: unknown): Language {
  return value === "en" ? "en" : "zh";
}

export function translate(
  language: Language,
  zh: string,
  en: string
): string {
  return language === "en" ? en : zh;
}

export function getLocale(language: Language): string {
  return language === "en" ? "en-US" : "zh-CN";
}

export const LANGUAGE_COOKIE = "eg_language";

export const ATTRIBUTE_NAMES: Record<string, { zh: string; en: string }> = {
  str: { zh: "力量 STR", en: "Strength STR" },
  int: { zh: "智慧 INT", en: "Intelligence INT" },
  cha: { zh: "魅力 CHA", en: "Charisma CHA" },
  cre: { zh: "创造力 CRE", en: "Creativity CRE" },
  vit: { zh: "活力 VIT", en: "Vitality VIT" },
};

export const DIFFICULTY_NAMES: Record<string, { zh: string; en: string }> = {
  easy: { zh: "简单任务", en: "Easy Quest" },
  growth: { zh: "成长任务", en: "Growth Quest" },
  epic: { zh: "史诗任务", en: "Epic Quest" },
};
