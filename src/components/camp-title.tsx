
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  playerId: string;
};

export default async function CampTitle({
  playerId,
}: Props) {
  await connection();

  const supabase = await createClient();

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("equipped_title_id, preferred_language")
      .eq("id", playerId)
      .maybeSingle();

  let title = null;
  let lookupFailed = Boolean(profileError);

  if (profile?.equipped_title_id) {

    const { data, error } = await supabase
      .from("title_definitions")
      .select("title_zh, title_en, icon")
      .eq("id", profile.equipped_title_id)
      .maybeSingle();

    title = data;
    lookupFailed = Boolean(error);

  }

  const language = getLanguage(profile?.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

  return (
    <div lang={getLocale(language)} className="my-5 space-y-3 text-center">

      {title ? (

        <div className="inline-block rounded-lg border border-[#AD8536] bg-[#EAC477]/20 px-5 py-2">

          <p className="font-serif font-medium text-[#AD8536]">
            {title.icon} {language === "en" ? title.title_en || title.title_zh : title.title_zh}
          </p>

          <p className="mt-1 text-xs text-[#AD8536]">
            {language === "zh" ? title.title_en : ""}
          </p>

        </div>

      ) : (

        <p className="text-xs text-[#79664D]">
          {lookupFailed
            ? t("暂时无法读取称号", "Unable to load title")
            : t("尚未佩戴称号", "No title equipped")}
        </p>

      )}

      <Link
        href="/honors"
        prefetch={false}
        className="block text-sm font-medium text-[#AD8536] hover:underline"
      >
        {t("✦ 查看荣誉殿堂", "✦ View Hall of Honors")}
      </Link>

    </div>
  );
}
