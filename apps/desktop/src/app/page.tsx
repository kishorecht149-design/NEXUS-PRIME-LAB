import dynamic from 'next/dynamic';

const DesktopShell = dynamic(
  () => import('../components/DesktopShell').then((module) => module.DesktopShell),
  {
    ssr: false,
    loading: () => (
      <main className="flex h-screen w-screen items-center justify-center bg-[#04070d] text-slate-300">
        Initializing NEXUS LAB runtime...
      </main>
    ),
  },
);

export default function Home() {
  return <DesktopShell />;
}
