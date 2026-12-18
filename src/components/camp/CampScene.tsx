"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { Language } from "@/lib/i18n";

const ASSET = "/assets/characters/novaryn/";
const SIZE = 154;
const SPEED = 110;
const FRAME_TIME = 150;
const SLEEP_DELAY = 5 * 60 * 1000;
const ROAM_MIN_DELAY = 3000;
const ROAM_MAX_DELAY = 6000;
const ROAM_DISTANCE = 120;

const BUILDINGS = [
  {
    name: "旅者帐篷",
    en: "Wayfarer's Tent",
    href: "/camp",
    x: 21, y: 25, width: 14, height: 22,
  },
  {
    name: "心灵古树",
    en: "Heart Tree",
    href: "/honors",
    x: 50, y: 22, width: 22, height: 25,
  },
  {
    name: "魔法故事书亭",
    en: "Storybook Pavilion",
    href: "/journal",
    x: 82, y: 23, width: 16, height: 29,
  },
  {
    name: "永恒篝火",
    en: "Eternal Campfire",
    href: "/quests/focus",
    x: 47, y: 49, width: 9, height: 11,
  },
  {
    name: "星辉委托板",
    en: "Soulstar Quest Board",
    href: "/quests",
    x: 22, y: 61, width: 12, height: 19,
  },
];

const images = [
  "dragon1.png",
  "dragon2.png",
  "dragonwalk1.png",
  "dragonwalk2.png",
  "dragonblink.png",
  "dragonsleep.png",
];

const MOVEMENT_KEYS = [
  "w", "a", "s", "d",
  "arrowup", "arrowdown",
  "arrowleft", "arrowright",
];

type Point = {
  x: number;
  y: number;
};

type CampSceneProps = {
  playerId: string;
  latestCompletedAt: string | null;
  latestCompletionXp: number | null;
  completionLookupSucceeded: boolean;
  playerSpecies: string;
  playerIcon: string;
  language: Language;
  children: ReactNode;
  testMode?: boolean;
};

function nextRoamTime() {
  return performance.now()
    + ROAM_MIN_DELAY
    + Math.random() * (ROAM_MAX_DELAY - ROAM_MIN_DELAY);
}

function nextBlinkTime() {
  return performance.now() + 2000 + Math.random() * 3000;
}

function characterSize(width: number, height: number) {
  return Math.min(
    SIZE,
    width * 0.24,
    height * 0.24,
    window.innerWidth * 0.24,
    window.innerHeight * 0.24
  );
}

export default function CampScene({
  playerId,
  latestCompletedAt,
  latestCompletionXp,
  completionLookupSucceeded,
  playerSpecies,
  playerIcon,
  language,
  children,
  testMode = false,
}: CampSceneProps) {
  const t = (zh: string, en: string) =>
    language === "zh" ? zh : en;

  const [happy, setHappy] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [focusing, setFocusing] = useState(false);
  const [questReward, setQuestReward] =
    useState<number | null>(null);

  const [destination, setDestination] =
    useState<Point | null>(null);

  const [player, setPlayer] = useState({
    x: 0,
    y: 0,
    walking: false,
    facingRight: false,
    frame: 0,
  });

  const stage = useRef<HTMLElement>(null);
  const profileDialog = useRef<HTMLDialogElement>(null);

  const target = useRef<Point | null>(null);
  const keys = useRef(new Set<string>());

  const timer = useRef<
    ReturnType<typeof setTimeout> | null
  >(null);

  const focusMode = useRef(false);
  const celebrationActive = useRef(false);
  const lastInteraction = useRef(0);
  const nextRoamAt = useRef(0);

  function wakeUp() {
    lastInteraction.current = performance.now();
    setSleeping(false);
  }

  function stopMovement() {
    target.current = null;
    setDestination(null);
    keys.current.clear();
    nextRoamAt.current = nextRoamTime();
  }

  function clearReaction() {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    celebrationActive.current = false;
    setHappy(false);
    setCelebrating(false);
  }

  function openProfile(event: MouseEvent) {
    event.stopPropagation();
    stopMovement();
    wakeUp();

    if (profileDialog.current && !profileDialog.current.open) {
      profileDialog.current.showModal();
    }
  }

  function toggleFocus(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();

    focusMode.current = !focusMode.current;
    setFocusing(focusMode.current);

    wakeUp();
    stopMovement();
    clearReaction();
  }

  function celebrate(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();

    focusMode.current = false;
    setFocusing(false);

    wakeUp();
    stopMovement();
    clearReaction();

    celebrationActive.current = true;
    setHappy(true);
    setCelebrating(true);

    timer.current = setTimeout(() => {
      celebrationActive.current = false;
      setHappy(false);
      setCelebrating(false);
      timer.current = null;
    }, 2000);
  }

  function interact(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();

    if (
      focusMode.current ||
      celebrationActive.current ||
      profileDialog.current?.open
    ) return;

    wakeUp();
    stopMovement();
    clearReaction();

    setHappy(true);

    timer.current = setTimeout(() => {
      setHappy(false);
      timer.current = null;
    }, 2000);
  }

  function moveTo(event: MouseEvent<HTMLElement>) {
    if (
      focusMode.current ||
      celebrationActive.current ||
      profileDialog.current?.open
    ) return;

    wakeUp();

    const rect =
      event.currentTarget.getBoundingClientRect();

    const size = characterSize(rect.width, rect.height);

    const maxX = (rect.width - size) / 2;
    const maxY = (rect.height - size) / 2;

    const x =
      event.clientX - rect.left - rect.width / 2;

    const y =
      event.clientY - rect.top - rect.height / 2;

    const point = {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };

    target.current = point;
    setDestination(point);
  }

  useEffect(() => {
    lastInteraction.current = performance.now();
    nextRoamAt.current = nextRoamTime();

    function cancelDestination() {
      target.current = null;
      setDestination(null);
      nextRoamAt.current = nextRoamTime();
    }

    function keyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();

      if (
        !MOVEMENT_KEYS.includes(key) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        profileDialog.current?.open ||
        focusMode.current ||
        celebrationActive.current
      ) return;

      if (
        event.target instanceof HTMLElement &&
        (
          event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(
            event.target.tagName
          )
        )
      ) return;

      event.preventDefault();

      keys.current.add(key);

      if (target.current) cancelDestination();
    }

    function keyUp(event: KeyboardEvent) {
      keys.current.delete(event.key.toLowerCase());
    }

    function clearKeys() {
      keys.current.clear();
      cancelDestination();
    }

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clearKeys);

    document.addEventListener(
      "visibilitychange",
      clearKeys
    );

    let animationId = 0;
    let lastTime = 0;
    let walkTime = 0;

    let x = 0;
    let y = 0;
    let facingRight = false;
    let wasWalking = false;
    let wasSleeping = false;
    let wasBlinking = false;

    let nextBlinkAt = nextBlinkTime();
    let blinkUntil = 0;

    function animate(time: number) {
      const delta = lastTime
        ? Math.min((time - lastTime) / 1000, 0.05)
        : 0;

      lastTime = time;

      const oldX = x;
      const oldY = y;

      const paused =
        focusMode.current ||
        celebrationActive.current ||
        Boolean(profileDialog.current?.open);

      if (paused) {
        keys.current.clear();
        target.current = null;
        lastInteraction.current = time;
        nextRoamAt.current = time + ROAM_MIN_DELAY;
      }

      const pressed = keys.current;

      let dx = 0;
      let dy = 0;

      if (pressed.has("w") || pressed.has("arrowup")) dy -= 1;
      if (pressed.has("s") || pressed.has("arrowdown")) dy += 1;
      if (pressed.has("a") || pressed.has("arrowleft")) dx -= 1;
      if (pressed.has("d") || pressed.has("arrowright")) dx += 1;

      const keyboardMoving = dx !== 0 || dy !== 0;
      const step = SPEED * delta;

      if (pressed.size > 0) {
        lastInteraction.current = time;

        if (target.current) cancelDestination();

        nextRoamAt.current = time + 10000;
      }

      if (keyboardMoving) {
        const length = Math.hypot(dx, dy);

        x += (dx / length) * step;
        y += (dy / length) * step;
      }

      const shouldSleep =
        !paused &&
        pressed.size === 0 &&
        !timer.current &&
        time - lastInteraction.current >= SLEEP_DELAY;

      if (shouldSleep !== wasSleeping) {
        if (shouldSleep && target.current) {
          cancelDestination();
        }

        setSleeping(shouldSleep);
        wasSleeping = shouldSleep;

        if (!shouldSleep) {
          nextRoamAt.current = nextRoamTime();
        }
      }

      if (
        !paused &&
        !shouldSleep &&
        pressed.size === 0 &&
        !target.current &&
        !timer.current &&
        stage.current &&
        document.visibilityState === "visible" &&
        document.hasFocus() &&
        time >= nextRoamAt.current
      ) {
        const width = stage.current.clientWidth;
        const height = stage.current.clientHeight;
        const size = characterSize(width, height);

        const maxX = (width - size) / 2;
        const maxY = (height - size) / 2;

        const angle = Math.random() * Math.PI * 2;

        const distance =
          50 + Math.random() * (ROAM_DISTANCE - 50);

        const roamX = Math.max(
          -maxX,
          Math.min(maxX, x + Math.cos(angle) * distance)
        );

        const roamY = Math.max(
          -maxY,
          Math.min(maxY, y + Math.sin(angle) * distance)
        );

        if (Math.hypot(roamX - x, roamY - y) > 20) {
          target.current = { x: roamX, y: roamY };
        }

        nextRoamAt.current = nextRoamTime();
      }

      if (!paused && !keyboardMoving && target.current) {
        const toX = target.current.x - x;
        const toY = target.current.y - y;
        const distance = Math.hypot(toX, toY);

        if (distance <= step) {
          x = target.current.x;
          y = target.current.y;
          cancelDestination();
        } else if (distance > 0) {
          x += (toX / distance) * step;
          y += (toY / distance) * step;
        }
      }

      if (stage.current) {
        const width = stage.current.clientWidth;
        const height = stage.current.clientHeight;
        const size = characterSize(width, height);

        const maxX = (width - size) / 2;
        const maxY = (height - size) / 2;

        x = Math.max(-maxX, Math.min(maxX, x));
        y = Math.max(-maxY, Math.min(maxY, y));

        if (
          target.current &&
          (
            Math.abs(target.current.x) > maxX ||
            Math.abs(target.current.y) > maxY
          )
        ) {
          cancelDestination();
        }
      }

      const walking =
        Math.hypot(x - oldX, y - oldY) > 0.001;

      const canBlink =
        !shouldSleep &&
        !walking &&
        !target.current &&
        !timer.current &&
        pressed.size === 0 &&
        document.visibilityState === "visible" &&
        document.hasFocus();

      if (!canBlink) {
        blinkUntil = 0;
        nextBlinkAt = nextBlinkTime();
      } else if (time >= nextBlinkAt) {
        blinkUntil = time + 150;
        nextBlinkAt = nextBlinkTime();
      }

      const isBlinking = canBlink && time < blinkUntil;

      if (isBlinking !== wasBlinking) {
        setBlinking(isBlinking);
        wasBlinking = isBlinking;
      }

      if (x - oldX > 0.01) facingRight = true;
      else if (x - oldX < -0.01) facingRight = false;

      walkTime = walking
        ? walkTime + delta * 1000
        : 0;

      if (
        walking ||
        wasWalking ||
        x !== oldX ||
        y !== oldY
      ) {
        setPlayer({
          x,
          y,
          walking,
          facingRight,
          frame: Math.floor(walkTime / FRAME_TIME) % 2,
        });
      }

      wasWalking = walking;

      animationId = requestAnimationFrame(animate);
    }

    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);

      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clearKeys);

      document.removeEventListener(
        "visibilitychange",
        clearKeys
      );

      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, []);

  // Real quest completion celebration
  useEffect(() => {
    if (!completionLookupSucceeded) return;

    const completedTime = latestCompletedAt
      ? Date.parse(latestCompletedAt)
      : 0;

    if (!Number.isFinite(completedTime)) return;

    const storageKey =
      "eternalglade:camp:last-completion:" + playerId;

    try {
      const previous = sessionStorage.getItem(storageKey);

      if (
        previous === null ||
        !Number.isFinite(Number(previous))
      ) {
        sessionStorage.setItem(
          storageKey,
          String(completedTime)
        );
        return;
      }

      if (completedTime <= Number(previous)) return;

    } catch {
      return;
    }

    const start = window.setTimeout(() => {
      try {
        const previous = Number(
          sessionStorage.getItem(storageKey) ?? "0"
        );

        if (completedTime <= previous) return;

        sessionStorage.setItem(
          storageKey,
          String(completedTime)
        );
      } catch {
        return;
      }

      if (timer.current !== null) {
        clearTimeout(timer.current);
      }

      focusMode.current = false;
      setFocusing(false);

      keys.current.clear();
      target.current = null;
      setDestination(null);

      lastInteraction.current = performance.now();
      nextRoamAt.current = nextRoamTime();

      setSleeping(false);

      celebrationActive.current = true;

      setHappy(true);
      setCelebrating(true);
      setQuestReward(latestCompletionXp);

      timer.current = setTimeout(() => {
        celebrationActive.current = false;
        setHappy(false);
        setCelebrating(false);
        setQuestReward(null);
        timer.current = null;
      }, 2000);

    }, 0);

    return () => window.clearTimeout(start);

  }, [
    playerId,
    latestCompletedAt,
    latestCompletionXp,
    completionLookupSucceeded,
  ]);

  const currentImage = player.walking
    ? player.frame === 0
      ? "dragonwalk1.png"
      : "dragonwalk2.png"
    : celebrating || happy
      ? "dragon2.png"
      : sleeping
        ? "dragonsleep.png"
        : blinking
          ? "dragonblink.png"
          : "dragon1.png";

  const animation = player.walking
    ? ""
    : celebrating
      ? "dragon-celebrate"
      : focusing
        ? "dragon-focus"
        : "dragon-idle";

  return (
    <div className="camp-camera-viewport relative h-dvh w-full overflow-hidden bg-[#14291F]">
    <main
      ref={stage}
      onClick={moveTo}
      className="absolute cursor-crosshair overflow-hidden bg-[#14291F]"
      style={{
        width: "max(100vw, 150dvh)",
        height: "max(100dvh, 66.66666666666667vw)",
        left: `clamp(calc(100vw - max(100vw, 150dvh)), calc((100vw - max(100vw, 150dvh)) / 2 + ${-player.x}px), 0px)`,
        top: `clamp(calc(100dvh - max(100dvh, 66.66666666666667vw)), calc((100dvh - max(100dvh, 66.66666666666667vw)) / 2 + ${-player.y}px), 0px)`,
        backgroundImage: "url('/assets/camp/camp-day.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated",
      }}
    >
      {/* Interactive buildings */}

      <div
        className="pointer-events-none absolute z-20"
        style={{
          left: "50%",
          top: "50%",
          width: "100%",
          height: "100%",
          transform: "translate(-50%, -50%)",
        }}
      >
        {BUILDINGS.map((building) => {
          const name = t(building.name, building.en);

          const style = {
            left: `${building.x}%`,
            top: `${building.y}%`,
            width: `${building.width}%`,
            height: `${building.height}%`,
            transform: "translate(-50%, -50%)",
          };

          const className =
            "group pointer-events-auto absolute flex cursor-pointer items-end justify-center rounded-xl border-2 border-transparent transition-colors hover:border-[#EAC477]/70 hover:bg-[#EAC477]/10 focus-visible:border-[#EAC477]";

          const label = (
            <span className="whitespace-nowrap rounded-lg border border-[#EAC477]/40 bg-[#17271D]/90 px-3 py-1.5 text-xs text-[#EAC477] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {name}
            </span>
          );

          return building.href === "/camp" ? (
            <button
              key={building.href}
              type="button"
              title={name}
              aria-label={name}
              onClick={openProfile}
              className={className}
              style={style}
            >
              {label}
            </button>
          ) : (
            <Link
              key={building.href}
              href={building.href}
              prefetch={false}
              title={name}
              aria-label={name}
              onClick={(event) => event.stopPropagation()}
              className={className}
              style={style}
            >
              {label}
            </Link>
          );
        })}
      </div>

      {/* Movement instructions */}

      <div className="pointer-events-none fixed left-1/2 top-4 z-10 hidden -translate-x-1/2 space-y-1 rounded-xl bg-[#17271D]/75 px-4 py-2 text-center text-xs text-[#F3E6C5] md:block">
        <p>
          {t("WASD / 方向键移动", "WASD / Arrow Keys to Move")}
        </p>
        <p>
          {t("点击地面探索", "Click the ground to explore")}
        </p>
      </div>

      {/* Profile shortcut */}

      <button
        type="button"
        onClick={openProfile}
        className="fixed left-4 top-4 z-30 rounded-xl border border-[#EAC477]/60 bg-[#17271D]/90 px-4 py-2 text-sm text-[#F3E6C5] shadow-lg"
      >
        {playerIcon} {t("旅者档案", "Wayfarer")}
      </button>

      {/* Hidden production test controls */}

      {testMode && (
        <>
          <button
            type="button"
            onClick={toggleFocus}
            disabled={celebrating}
            className="fixed bottom-24 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-[#84A86B] bg-[#263D35] px-6 py-3 text-[#B9E3AD]"
          >
            {focusing
              ? t("结束专注", "End Focus")
              : t("开始专注", "Start Focus")}
          </button>

          <button
            type="button"
            onClick={celebrate}
            disabled={celebrating}
            className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-[#EAC477] bg-[#365B48] px-6 py-3 text-[#EAC477]"
          >
            ✦ {t("完成委托（测试）", "Complete Quest (Test)")}
          </button>
        </>
      )}

      {/* Destination marker */}

      {celebrating && questReward !== null && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-xl border border-[#EAC477]/70 bg-[#17271D]/90 px-6 py-3 text-center text-[#EAC477] shadow-xl"
        >
          <p className="text-sm">
            ✦ {t("委托已完成", "Quest Completed")}
          </p>

          <p className="mt-1 text-xl font-semibold">
            +{questReward} XP
          </p>
        </div>
      )}

      {destination && (
        <div
          className="pointer-events-none absolute h-6 w-6 rounded-full border-2 border-[#EAC477] opacity-80"
          style={{
            left: `calc(50% + ${destination.x}px)`,
            top: `calc(50% + ${destination.y}px)`,
            transform: "translate(-50%, -50%)",
            boxShadow: "0 0 15px rgba(234,196,119,0.5)",
          }}
        >
          <div className="absolute inset-[6px] rounded-full bg-[#EAC477]" />
        </div>
      )}

      {/* Character */}

      <button
        type="button"
        onClick={interact}
        aria-label={t("与角色互动", "Interact with your wayfarer")}
        className="absolute cursor-pointer select-none"
        style={{
          width: `min(${SIZE}px, 24vw, 24dvh)`,
          height: `min(${SIZE}px, 24vw, 24dvh)`,
          left: `calc(50% + ${player.x}px)`,
          top: `calc(50% + ${player.y}px)`,
          transform: "translate(-50%, -50%)",
        }}
      >
        {/* Character shadow */}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[50%]"
          style={{
            left: "50%",
            bottom: "5%",
            width: "55%",
            height: "13%",
            transform: "translateX(-50%)",
            background: "rgba(20, 35, 15, 0.45)",
            filter: "blur(3px)",
          }}
        />

        {sleeping && !player.walking && !happy && (
          <div className="pointer-events-none absolute right-[20%] top-[15%] z-10 font-bold text-[#EAC477]">
            <span className="sleep-z absolute">Z</span>

            <span
              className="sleep-z absolute text-xl"
              style={{ animationDelay: "1s" }}
            >
              z
            </span>

            <span
              className="sleep-z absolute text-sm"
              style={{ animationDelay: "2s" }}
            >
              z
            </span>
          </div>
        )}

        {celebrating && !player.walking && (
          <div className="pointer-events-none absolute inset-0 z-20">
            {[
              { x: 15, y: 30, delay: 0 },
              { x: 30, y: 10, delay: 0.2 },
              { x: 65, y: 15, delay: 0.1 },
              { x: 85, y: 40, delay: 0.3 },
              { x: 20, y: 65, delay: 0.2 },
              { x: 80, y: 70, delay: 0.1 },
            ].map((star, index) => (
              <span
                key={index}
                className="celebration-star absolute text-2xl text-[#EAC477]"
                style={{
                  left: `${star.x}%`,
                  top: `${star.y}%`,
                  animationDelay: `${star.delay}s`,
                  textShadow: "0 0 12px #EAC477",
                }}
              >
                ✦
              </span>
            ))}
          </div>
        )}

        <div
          className="relative h-full w-full"
          style={{
            transform: player.facingRight
              ? "scaleX(-1)"
              : "scaleX(1)",
          }}
        >
          <div className={`relative h-full w-full ${animation}`}>
            {playerSpecies === "novaryn" ? (
              images.map((image) => (
                <Image
                  key={image}
                  src={ASSET + image}
                  alt=""
                  fill
                  unoptimized
                  loading="eager"
                  draggable={false}
                  className={`object-contain ${
                    currentImage === image
                      ? "opacity-100"
                      : "opacity-0"
                  }`}
                  style={{ imageRendering: "pixelated" }}
                />
              ))
            ) : (
              
  playerSpecies === "aelkin" ||
  playerSpecies === "florix" ? (
    <Image
      src={`/assets/characters/${playerSpecies}/idle.png`}
      alt=""
      fill
      unoptimized
      draggable={false}
      className="object-contain"
      style={{ imageRendering: "pixelated" }}
    />
  ) : (
    <span
                className="absolute inset-0 flex items-center justify-center"
                style={{ fontSize: "min(84px, 16vw, 16dvh)" }}
              >
                {playerIcon}
              </span>
  )

            )}
          </div>
        </div>
      </button>

      {/* Mobile navigation */}

      {!testMode && (
        <nav className="fixed inset-x-2 bottom-2 z-30 grid grid-cols-4 gap-1 rounded-xl border border-[#EAC477]/40 bg-[#17271D]/90 p-2 text-center text-xs text-[#F3E6C5] sm:hidden">
          {[
            ["/quests", t("委托", "Quests"), "📜"],
            ["/quests/focus", t("专注", "Focus"), "🔥"],
            ["/journal", t("日志", "Journal"), "📖"],
            ["/honors", t("荣誉", "Honors"), "✦"],
          ].map(([href, label, icon]) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              onClick={(event) => event.stopPropagation()}
              className="rounded-lg p-2"
            >
              <span className="block text-xl">{icon}</span>
              {label}
            </Link>
          ))}
        </nav>
      )}

      {/* Wayfarer profile panel */}

      <dialog
        ref={profileDialog}
        aria-labelledby="wayfarer-dialog-title"
        onClick={(event) => event.stopPropagation()}
        onClose={() => {
          lastInteraction.current = performance.now();
          nextRoamAt.current = nextRoamTime();
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-lg cursor-default overflow-y-auto border-l border-[#EAC477]/50 bg-[#202B40] p-5 text-[#F4E8D1] backdrop:bg-black/60"
      >
        <div className="mb-6 flex items-center justify-between gap-3">

          <h2
            id="wayfarer-dialog-title"
            className="font-serif text-xl text-[#EAC477]"
          >
            {t("旅者档案", "Wayfarer Profile")}
          </h2>

          <button
            type="button"
            onClick={() => profileDialog.current?.close()}
            className="rounded-lg border border-[#EAC477]/40 px-4 py-2 text-[#EAC477]"
          >
            {t("关闭", "Close")}
          </button>

        </div>

        {children}

      </dialog>
    </main>
    </div>
  );
}