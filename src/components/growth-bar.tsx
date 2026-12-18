
import {
  getLevelProgress,
  type GrowthType,
} from "@/lib/game/growth";
import { translate, type Language } from "@/lib/i18n";

type Props = {
  name: string;
  xp: number;
  color: string;
  type?: GrowthType;
  language: Language;
};

export default function GrowthBar({
  name,
  xp,
  color,
  type = "player",
  language,
}: Props) {
  const growth = getLevelProgress(xp, type);
  const t = (zh: string, en: string) => translate(language, zh, en);

  return (
    <div className="space-y-2 text-left">
      <div className="flex items-center justify-between gap-3">

        <span className="font-medium">
          {name}
        </span>

        <span className="font-semibold">
          Lv.{growth.level}
        </span>

      </div>

      <div
        role="progressbar"
        aria-label={t(`${name}等级进度`, `${name} level progress`)}
        aria-valuenow={growth.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-3 overflow-hidden rounded-full bg-black/15"
      >
        <div
          className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none"
          style={{
            width: `${growth.progress}%`,
            backgroundColor: color,
          }}
        />
      </div>

      <div className="flex justify-between gap-2 text-xs opacity-80">
        <span>
          {growth.earnedXp} / {growth.requiredXp} XP
        </span>

        <span>
          {t(`距升级还需 ${growth.remainingXp} XP`, `${growth.remainingXp} XP to next level`)}
        </span>
      </div>
    </div>
  );
}
