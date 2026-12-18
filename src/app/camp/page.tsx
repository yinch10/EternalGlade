import CharacterImage from "next/image";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getLevelProgress } from "@/lib/game/growth";
import CampScene from "@/components/camp/CampScene";
import GrowthRadar from "@/components/camp/GrowthRadar";

import {
  getLanguage,
  getLocale,
  translate,
  type Language,
} from "@/lib/i18n";

import { getCookieLanguage } from "@/lib/i18n/server";

const speciesInfo = {
  aelkin: {
    zh: "艾尔尼斯人",
    en: "Aelkin",
    icon: "🧝",
    descriptionZh:
      "来自古老森林的旅者，拥有探索未知世界的勇气。",
    descriptionEn:
      "A traveler from the ancient forest, with the courage to explore the unknown.",
  },

  florix: {
    zh: "芙洛灵狐",
    en: "Florix",
    icon: "🦊",
    descriptionZh:
      "诞生于自然魔法之中的灵狐，充满灵性与智慧。",
    descriptionEn:
      "A spirit fox born from natural magic, filled with wisdom and wonder.",
  },

  novaryn: {
    zh: "诺瓦幼龙",
    en: "Novaryn",
    icon: "🐉",
    descriptionZh:
      "由星辰孕育的幼龙，怀抱着无限的梦想与可能。",
    descriptionEn:
      "A young dragon born from the stars, carrying endless dreams and possibilities.",
  },
};

type Props = {
  searchParams: Promise<{ error?: string }>;
};

// Character awakening

async function awakenCharacter() {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "create_player_profile"
  );

  if (error) {
    console.warn("Awaken character:", error);
    redirect("/camp?error=creation");
  }

  revalidatePath("/camp");
  redirect("/camp");
}

// Sign out

async function logout() {
  "use server";

  const supabase = await createClient();

  const { error } = await supabase.auth.signOut({
    scope: "local",
  });

  if (error) {
    console.warn("Logout:", error);
    redirect("/camp?error=logout");
  }

  redirect("/login");
}

// Localized growth bar

function GrowthBar({
  name,
  xp,
  color,
  language,
  type = "attribute",
}: {
  name: string;
  xp: number;
  color: string;
  language: Language;
  type?: "player" | "attribute";
}) {
  const progress = getLevelProgress(xp, type);

  const t = (zh: string, en: string) =>
    translate(language, zh, en);

  const format = (value: number) =>
    new Intl.NumberFormat(
      getLocale(language),
      { maximumFractionDigits: 2 }
    ).format(value);

  return (
    <div className="space-y-2">

      <div className="flex justify-between text-sm font-medium">
        <span>{name}</span>
        <span>Lv.{progress.level}</span>
      </div>

      <div
        role="progressbar"
        aria-label={t(`${name}等级进度`, `${name} level progress`)}
        aria-valuenow={progress.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-3 overflow-hidden rounded-full bg-black/15"
      >
        <div
          className="h-full rounded-full"
          style={{
            backgroundColor: color,
            width: `${progress.progress}%`,
          }}
        />
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-xs opacity-75">

        <span>
          {format(progress.earnedXp)}
          {" / "}
          {format(progress.requiredXp)} XP
        </span>

        <span>
          {t(
            `距升级还需 ${format(progress.remainingXp)} XP`,
            `${format(progress.remainingXp)} XP to next level`
          )}
        </span>

      </div>

    </div>
  );
}

// Main camp

async function CampContent({
  searchParams,
}: Props) {
  await connection();

  const params = await searchParams;
  const cookieLanguage = await getCookieLanguage();
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select(`
        id,
        nickname,
        species,
        xp,
        str_xp,
        int_xp,
        cha_xp,
        cre_xp,
        vit_xp,
        preferred_language,
        equipped_title_id
      `)
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.warn("Camp profile:", profileError);

    return (
      <p className="py-12 text-center text-[#F4E8D1]">
        暂时无法读取角色资料。 Unable to load your profile.
      </p>
    );
  }

  // First-time character creation

  if (!profile) {
    const t = (zh: string, en: string) =>
      translate(cookieLanguage, zh, en);

    return (
      <section
        lang={getLocale(cookieLanguage)}
        className="mx-auto w-full max-w-md space-y-6 px-5 py-12 text-center"
      >

        <p className="text-5xl text-[#EAC477]">
          ✦
        </p>

        <h1 className="font-serif text-3xl text-[#EAC477]">
          {t("森林中的苏醒", "Awakening in the Forest")}
        </h1>

        <p className="text-[#F4E8D1]">
          {t(
            "你的冒险即将开始。",
            "Your adventure is about to begin."
          )}
        </p>

        {params.error && (
          <p className="text-sm text-red-300">
            {t(
              "暂时无法创建角色，请重试。",
              "Unable to create your character. Please try again."
            )}
          </p>
        )}

        <form action={awakenCharacter}>
          <button className="w-full rounded-xl bg-[#365B48] py-4 text-[#F4E8D1]">
            {t("开启我的冒险", "Begin My Adventure")}
          </button>
        </form>

        <form action={logout}>
          <button className="text-sm text-[#84A86B]">
            {t("退出登录", "Sign Out")}
          </button>
        </form>

      </section>
    );
  }

  // Read player language

  const language = getLanguage(
    profile.preferred_language
  );

  const t = (zh: string, en: string) =>
    translate(language, zh, en);

  const species =
    speciesInfo[
      profile.species as keyof typeof speciesInfo
    ] ?? speciesInfo.novaryn;

  // Equipped title

  const titleResult = profile.equipped_title_id
    ? await supabase
        .from("title_definitions")
        .select("title_zh, title_en, icon")
        .eq("id", profile.equipped_title_id)
        .maybeSingle()
    : null;

  const title = titleResult?.data;

  const latestCompletion = await supabase
    .from("player_quests")
    .select("completed_at, awarded_xp")
    .eq("player_id", user.id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestCompletion.error) {
    console.warn(
      "Latest quest completion:",
      latestCompletion.error
    );
  }

  const completionXp =
    latestCompletion.data?.awarded_xp == null
      ? null
      : Number(latestCompletion.data.awarded_xp);

  // Five growth attributes

  const attributes = [
    {
      name: t("力量 STR", "Strength STR"),
      xp: Number(profile.str_xp),
      color: "#C17A55",
    },
    {
      name: t("智慧 INT", "Intelligence INT"),
      xp: Number(profile.int_xp),
      color: "#5489C7",
    },
    {
      name: t("魅力 CHA", "Charisma CHA"),
      xp: Number(profile.cha_xp),
      color: "#9380B5",
    },
    {
      name: t("创造力 CRE", "Creativity CRE"),
      xp: Number(profile.cre_xp),
      color: "#AD8536",
    },
    {
      name: t("活力 VIT", "Vitality VIT"),
      xp: Number(profile.vit_xp),
      color: "#689D78",
    },
  ];

  // Navigation shortcuts

  const navigation = [
    {
      href: "/quests",
      label: t("星辉委托板", "Soulstar Quest Board"),
      icon: "📜",
    },
    {
      href: "/honors",
      label: t("荣誉殿堂", "Hall of Honors"),
      icon: "🏅",
    },
    {
      href: "/journal",
      label: t("冒险日志", "Adventure Journal"),
      icon: "📖",
    },
  ];

  return (
    <div
      lang={getLocale(language)}
      className="relative min-h-dvh w-full"
    >

      {/* Settings */}

      <Link
        href="/settings"
        prefetch={false}
        title={t("旅人设置", "Settings")}
        aria-label={t("旅人设置", "Settings")}
        className="fixed right-4 top-4 z-40 flex h-12 w-12 items-center justify-center rounded-xl border border-[#EAC477]/40 bg-[#293447] text-2xl text-[#EAC477] hover:bg-[#365B48]"
      >
        ⚙
      </Link>

      {/* Official interactive camp */}

      <CampScene
        playerId={user.id}
        latestCompletedAt={
          latestCompletion.data?.completed_at ?? null
        }
        latestCompletionXp={
          completionXp !== null &&
          Number.isFinite(completionXp)
            ? completionXp
            : null
        }
        completionLookupSucceeded={!latestCompletion.error}
        playerSpecies={String(profile.species)}
        playerIcon={species.icon}
        language={language}
      >

        <div className="space-y-6">

          {/* Welcome */}

          <header className="space-y-5 text-center">

            <p className="text-sm tracking-widest text-[#84A86B]">
              ETERNALGLADE
            </p>

            <h1 className="font-serif text-3xl text-[#EAC477]">
              {t(
                `欢迎回家，${profile.nickname}。`,
                `Welcome home, ${profile.nickname}.`
              )}
            </h1>

          </header>

          {params.error === "logout" && (
            <p className="text-center text-sm text-red-300">
              {t(
                "退出登录失败，请重试。",
                "Unable to sign out. Please try again."
              )}
            </p>
          )}

          {/* Character card */}

          <section className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#293447] p-6 text-[#EAC477]">

            <div className="space-y-4 text-center">

              <p className="text-sm">
                {t("✦ 你的旅者 ✦", "✦ Your Wayfarer ✦")}
              </p>

              
  <div className="relative mx-auto h-40 w-40">
    <CharacterImage
      src={
        profile.species === "aelkin"
          ? "/assets/characters/aelkin/idle.png"
          : profile.species === "florix"
            ? "/assets/characters/florix/idle.png"
            : "/assets/characters/novaryn/dragon1.png"
      }
      alt={t(species.zh, species.en)}
      fill
      unoptimized
      className="object-contain"
      style={{ imageRendering: "pixelated" }}
    />
  </div>


              <h2 className="font-serif text-2xl text-[#F4E8D1]">
                {t(species.zh, species.en)}
              </h2>

              {language === "zh" && (
                <p className="text-sm text-[#84A86B]">
                  {species.en}
                </p>
              )}

              <p className="text-sm leading-relaxed text-[#C4D49A]">
                {t(
                  species.descriptionZh,
                  species.descriptionEn
                )}
              </p>

              {title && (
                <div className="inline-block rounded-lg border border-[#EAC477]/40 px-4 py-2">
                  {title.icon}{" "}
                  {t(
                    title.title_zh,
                    title.title_en || title.title_zh
                  )}
                </div>
              )}

            </div>

            <hr className="border-[#84A86B]/30" />

            <GrowthBar
              name={t("冒险者", "Adventurer")}
              xp={Number(profile.xp)}
              type="player"
              color="#EAC477"
              language={language}
            />

            <p className="text-center text-xs text-[#F4E8D1]">
              {t("累计经验", "Total Experience")}：
              {profile.xp} XP
            </p>

          </section>

          {/* Attribute growth */}

          <section className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

            <h2 className="text-center font-serif text-xl">
              {t(
                "五大心灵星辉",
                "The Five Soulstars"
              )}
            </h2>

            <GrowthRadar attributes={attributes} language={language} />

            {attributes.map((attribute) => (
              <GrowthBar
                key={attribute.name}
                name={attribute.name}
                xp={attribute.xp}
                color={attribute.color}
                language={language}
              />
            ))}

          </section>

          {/* Navigation */}

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border border-[#EAC477]/50 bg-[#365B48] p-4 text-center text-sm font-medium text-[#F4E8D1] hover:bg-[#527D49]"
              >
                <span className="text-2xl">
                  {item.icon}
                </span>

                {item.label}

              </Link>
            ))}

          </section>

          {/* Logout */}

          <form action={logout} className="text-center">

            <button
              type="submit"
              className="rounded-lg border border-[#84A86B]/40 px-6 py-3 text-sm text-[#84A86B] hover:bg-[#293447]"
            >
              {t("退出登录", "Sign Out")}
            </button>

          </form>

          {/* Footer */}

          <footer className="py-4 text-center text-sm italic text-[#84A86B]">
            {t(
              "人生，就是你最伟大的冒险。",
              "Life is your greatest adventure."
            )}
          </footer>

        </div>

      </CampScene>

    </div>
  );
}

export default function CampPage({
  searchParams,
}: Props) {
  return (
    <div className="min-h-dvh bg-[#202B40]">

      <Suspense
        fallback={
          <p className="py-12 text-center text-[#EAC477]">
            Loading... / 正在载入...
          </p>
        }
      >
        <CampContent searchParams={searchParams} />
      </Suspense>

    </div>
  );
}