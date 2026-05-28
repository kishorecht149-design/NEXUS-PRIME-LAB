'use client';

export default function ErrorPage() {
  return (
    <main className="flex h-screen w-screen items-center justify-center bg-[#04070d] text-slate-300">
      <div className="rounded-3xl border border-[#1a2236] bg-[#09111d]/90 px-8 py-6 text-center">
        <div className="text-sm uppercase tracking-[0.3em] text-amber-300">NEXUS LAB</div>
        <div className="mt-3 text-2xl text-white">Runtime initialization fault</div>
      </div>
    </main>
  );
}
