
import Image from "next/image";

export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[#202B40] px-6 py-12 text-center">

      {/* Brand Logo */}
      <Image
        src="/assets/brand/logo_full.png"
        alt="EternalGlade 永恒之境"
        width={420}
        height={420}
        priority
        className="h-auto w-[320px] md:w-[420px]"
      />

      {/* Welcome Message */}
      <h1 className="mt-6 font-serif text-2xl text-[#EAC477]">
        Welcome, Wayfarer.
      </h1>

      <p className="mt-3 text-[#F4E8D1]">
        欢迎你，旅者。
      </p>

      <p className="mt-4 max-w-md leading-relaxed text-[#C4D49A]">
        在这片属于你的森林中，
        每一次微小的努力，都将成为成长的星辉。
      </p>

      {/* Start Adventure Button */}
      <button className="mt-8 rounded-xl border border-[#EAC477] bg-[#365B48] px-10 py-4 text-lg text-[#F4E8D1] transition-colors hover:bg-[#527D49]">
        开启我的冒险
      </button>

      {/* Footer */}
      <footer className="mt-12 text-xs text-[#84A86B]">
        EternalGlade · Version 0.0.2
      </footer>

    </main>
  );
}
