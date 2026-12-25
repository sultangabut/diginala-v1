import { CircleHelp, SearchX, TriangleAlert } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';

interface NotFoundPageProps {
  onNavigate: (href: string) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  useSeo({
    title: 'Halaman Tidak Ditemukan (404)',
    description: 'Halaman yang Anda cari tidak tersedia atau telah dipindahkan.',
    noIndex: true,
  });

  return (
    <main
      id="main-content"
      className="max-w-[480px] mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center space-y-5 animate-page-enter"
    >
      <div className="relative w-56 h-40 mx-auto flex items-center justify-center" aria-hidden="true">
        <div className="w-44 h-32 rounded-lg bg-white border border-[#d4d4d4] shadow-sm flex flex-col overflow-hidden">
          <div className="h-6 px-2.5 bg-[#f2f2f2] border-b border-[#e5e5e5] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#d4d4d4]" />
            <span className="w-2 h-2 rounded-full bg-[#d4d4d4]" />
            <span className="w-2 h-2 rounded-full bg-[#d4d4d4]" />
          </div>
          <div className="flex-1 flex flex-col items-center justify-center gap-1 text-[#171717]">
            <SearchX className="w-7 h-7" />
            <strong className="text-2xl font-bold text-[#111111] tabular-nums leading-none">
              404
            </strong>
          </div>
        </div>
        <span className="absolute -top-1 right-3 w-9 h-9 rounded-lg bg-[#faf8f3] border border-[#e2d8be] text-[#8c6b1c] flex items-center justify-center shadow-sm">
          <TriangleAlert className="w-4 h-4" />
        </span>
        <span className="absolute bottom-0 left-3 w-9 h-9 rounded-lg bg-[#f2f2f2] border border-[#d4d4d4] text-[#262626] flex items-center justify-center shadow-sm">
          <CircleHelp className="w-4 h-4" />
        </span>
      </div>

      <div className="space-y-2">
        <h1 className="text-xl sm:text-2xl font-bold text-[#111111]">Halaman tidak ditemukan</h1>
        <p className="text-sm text-[#525252]">
          Sepertinya halaman yang Anda cari tidak ada atau sudah dipindahkan.
        </p>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center px-6 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
      >
        Kembali
      </button>
    </main>
  );
}
