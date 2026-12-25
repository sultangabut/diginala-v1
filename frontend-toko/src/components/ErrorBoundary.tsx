import React from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error captured by boundary fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#f7f7f7] flex items-center justify-center px-5 py-12">
          <div className="max-w-sm w-full bg-white border border-[#e5e5e5] rounded-lg p-7 text-center space-y-4">
            <div className="w-11 h-11 rounded-lg bg-[#faf7ef] border border-[#e2d8be] text-[#8c6b1c] mx-auto flex items-center justify-center">
              <TriangleAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[#111111]">Terjadi kendala tampilan</h1>
              <p className="text-sm text-[#525252]">
                Muat ulang halaman untuk melanjutkan aktivitas belanja Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Muat ulang</span>
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
