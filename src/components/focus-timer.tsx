
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { getLocale, translate, type Language } from "@/lib/i18n";

export type TimerSnapshot = {
  focus_state: "idle" | "running" | "paused" | "finished";
  focus_target_seconds: number;
  focus_elapsed_ms: number;
  focus_started_at: string | null;
  server_now: string;
};

type Props = {
  questId: string;
  questTitle: string;
  initialTimer: TimerSnapshot;
  language: Language;
  playerSpecies?: string | null;
};

function getElapsed(timer: TimerSnapshot) {
  let elapsed = Number(timer.focus_elapsed_ms);

  if (
    timer.focus_state === "running" &&
    timer.focus_started_at
  ) {
    elapsed += Math.max(
      0,
      Date.parse(timer.server_now) -
        Date.parse(timer.focus_started_at)
    );
  }

  return Math.min(
    elapsed,
    timer.focus_target_seconds * 1000
  );
}

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");

  return hours > 0
    ? `${hours}:${mm}:${ss}`
    : `${mm}:${ss}`;
}

export default function FocusTimer({
  questId,
  questTitle,
  initialTimer,
  language,
  playerSpecies,
}: Props) {
  const t = (zh: string, en: string) => translate(language, zh, en);
  const [timer, setTimer] = useState(initialTimer);
  const [minutes, setMinutes] = useState("25");

  const [elapsed, setElapsed] = useState(
    () => getElapsed(initialTimer)
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const base = getElapsed(timer);
    const anchor = performance.now();

    function tick() {
      const extra =
        timer.focus_state === "running"
          ? performance.now() - anchor
          : 0;

      setElapsed(
        Math.min(
          timer.focus_target_seconds * 1000,
          base + extra
        )
      );
    }

    tick();

    if (timer.focus_state !== "running") {
      return;
    }

    const interval = window.setInterval(tick, 250);

    return () => window.clearInterval(interval);
  }, [timer]);

  async function control(
    action: "start" | "pause" | "resume" | "finish"
  ) {
    if (loading) return;

    const duration = Number(minutes);

    if (
      action === "start" &&
      (!Number.isInteger(duration) ||
        duration < 1 ||
        duration > 720)
    ) {
      setError(t("请输入1至720分钟的专注时长。", "Enter a focus duration from 1 to 720 minutes."));
      return;
    }

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data, error: timerError } =
        await supabase.rpc("control_focus_timer", {
          p_quest_id: questId,
          p_action: action,
          p_target_minutes:
            action === "start" ? duration : null,
        });

      if (timerError) {
        console.warn("Focus timer:", timerError.code);

        if (timerError.code === "23505") {
          setError(
            t("你已有一个正在运行的计时器，请先暂停或结束它。", "You already have a running timer. Pause or finish it first.")
          );
        } else {
          setError(
            t("暂时无法操作计时器，请刷新页面后重试。", "Unable to control the timer. Refresh and try again.")
          );
        }

        return;
      }

      const nextTimer = data as TimerSnapshot;

      setTimer(nextTimer);
      setElapsed(getElapsed(nextTimer));

    } catch {
      setError(t("连接失败，请稍后重试。", "Connection failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  const state = timer.focus_state;

  const target =
    timer.focus_target_seconds * 1000;

  const remaining = Math.max(0, target - elapsed);

  const progress =
    target > 0
      ? Math.min(100, (elapsed / target) * 100)
      : 0;

  const reachedTarget =
    state !== "idle" && target > 0 && remaining === 0;

  const companionFocusing =
    state === "running" && !reachedTarget;

  const companionHappy =
    state === "finished" || reachedTarget;

  const companionIcon =
    playerSpecies === "aelkin"
      ? "🧝"
      : playerSpecies === "florix"
        ? "🦊"
        : "✦";

  const buttonStyle =
    "rounded-xl border border-[#EAC477] bg-[#365B48] px-6 py-3 text-[#F4E8D1] hover:bg-[#527D49] disabled:opacity-50";

  const displaySeconds =
    state === "idle"
      ? Math.max(0, Number(minutes) || 0) * 60
      : state === "finished"
        ? Math.floor(elapsed / 1000)
        : Math.ceil(remaining / 1000);

  return (
    <section lang={getLocale(language)} className="w-full max-w-lg space-y-6 text-center">

      <Link
        href="/quests"
        className="text-sm text-[#84A86B] hover:underline"
      >
        {t("← 返回星辉委托板", "← Back to Quest Board")}
      </Link>

      {/* Focus companion */}

      <div className="mx-auto w-fit">

        <div
          className={
            "relative mx-auto h-28 w-28 " +
            (
              companionFocusing
                ? "dragon-focus"
                : "dragon-idle"
            )
          }
        >

          {playerSpecies === "novaryn" ? (
            <>

              <Image
                src="/assets/characters/novaryn/dragon1.png"
                alt=""
                fill
                unoptimized
                loading="eager"
                draggable={false}
                className={
                  "object-contain " +
                  (
                    companionHappy
                      ? "opacity-0"
                      : "opacity-100"
                  )
                }
                style={{
                  imageRendering: "pixelated",
                }}
              />

              <Image
                src="/assets/characters/novaryn/dragon2.png"
                alt=""
                fill
                unoptimized
                loading="eager"
                draggable={false}
                className={
                  "object-contain " +
                  (
                    companionHappy
                      ? "opacity-100"
                      : "opacity-0"
                  )
                }
                style={{
                  imageRendering: "pixelated",
                }}
              />

            </>
          ) : (
            <span
              className="absolute inset-0 flex items-center justify-center text-6xl text-[#EAC477]"
            >
              {companionIcon}
            </span>
          )}

        </div>

      </div>

      <h1 className="font-serif text-3xl text-[#EAC477]">
        {t("心灵专注空间", "Soul Focus")}
      </h1>

      <p className="text-[#84A86B]">
        {language === "zh" ? "Soul Focus" : "心灵专注空间"}
      </p>

      <h2 className="text-xl text-[#F4E8D1]">
        {questTitle}
      </h2>

      <div className="rounded-3xl border border-[#EAC477]/40 bg-[#293447] p-8">

        <div
          role="timer"
          aria-label={t(`剩余时间 ${formatTime(Math.floor(displaySeconds))}`, `${formatTime(Math.floor(displaySeconds))} remaining`)}
          aria-live="off"
          className="mx-auto flex h-56 w-56 items-center justify-center rounded-full p-2"
          style={{
            background:
              `conic-gradient(#EAC477 ${progress}%, #495568 0)`,
          }}
        >

          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#202B40]">

            <p className="text-3xl text-[#EAC477]">
              ✦
            </p>

            <p className="mt-4 font-mono text-5xl text-[#F4E8D1]">
              {formatTime(
                Math.floor(displaySeconds)
              )}
            </p>

            <p className="mt-3 text-sm text-[#84A86B]">
              {state === "finished"
                ? t("实际专注时间", "Actual Focus Time")
                : reachedTarget
                  ? t("已达到专注目标", "Focus Goal Reached")
                  : state === "running"
                    ? t("专注中", "Focusing")
                    : state === "paused"
                      ? t("暂时休息", "Paused")
                      : t("准备专注", "Ready to Focus")}
            </p>

          </div>

        </div>

        {state === "idle" && (
          <div className="mt-8 space-y-4">

            <label
              htmlFor="minutes"
              className="block text-sm text-[#F4E8D1]"
            >
              {t("专注时长（分钟）", "Focus Duration (minutes)")}
            </label>

            <div className="flex justify-center gap-2">
              {[15, 25, 60].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={t(`设为 ${value} 分钟`, `Set to ${value} minutes`)}
                  aria-pressed={minutes === String(value)}
                  onClick={() =>
                    setMinutes(String(value))
                  }
                  className={`rounded-lg border border-[#EAC477]/40 px-4 py-2 text-sm ${
                    minutes === String(value)
                      ? "bg-[#365B48] text-[#EAC477]"
                      : "text-[#F4E8D1]"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>

            <input
              id="minutes"
              type="number"
              min={1}
              max={720}
              step={1}
              value={minutes}
              onChange={(e) =>
                setMinutes(e.target.value)
              }
              aria-label={t("专注时长（分钟）", "Focus duration in minutes")}
              className="w-full rounded-lg border border-[#EAC477]/40 bg-[#202B40] p-3 text-center text-[#F4E8D1]"
            />

            <button
              type="button"
              disabled={loading}
              onClick={() => control("start")}
              className={`${buttonStyle} w-full`}
            >
              {t("开始专注", "Start Focus")}
            </button>

          </div>
        )}

        {(state === "running" ||
          state === "paused") && (

          <div className="mt-8 flex justify-center gap-3">

            {!reachedTarget && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  control(
                    state === "running"
                      ? "pause"
                      : "resume"
                  )
                }
                className={buttonStyle}
              >
                {state === "running"
                  ? t("暂停", "Pause")
                  : t("继续", "Resume")}
              </button>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => control("finish")}
              className={buttonStyle}
            >
              {t("结束专注", "Finish Focus")}
            </button>

          </div>
        )}

        {state === "finished" && (
          <div className="mt-6 space-y-4">

            <p className="text-xl text-[#EAC477]">
              {t("专注记录已保存", "Focus Session Saved")}
            </p>

            <p className="text-sm leading-relaxed text-[#F4E8D1]">
              {t("每一刻专注都值得被铭记。如果你已经完成现实中的任务，可以在下方确认完成委托。", "Every focused moment is worth remembering. If you have completed the real-world task, confirm the quest below.")}
            </p>

            <Link
              href="/quests"
              className={`${buttonStyle} block`}
            >
              {t("返回我的任务", "Back to My Quests")}
            </Link>

          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-red-100 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

      </div>

      <p className="text-sm italic text-[#84A86B]">
        {t("每一刻专注，都是成长的微光。", "Every focused moment is a spark of growth.")}
      </p>

    </section>
  );
}
