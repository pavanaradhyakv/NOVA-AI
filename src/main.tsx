import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected UI error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[Nova ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#07090f] p-6 text-center text-[#f0f2f8]">
          <div className="w-full max-w-md rounded-2xl border border-[#243052] bg-[#0f1526] p-6 space-y-4">
            <h1 className="text-lg font-bold text-white">Nova recovered from an unexpected error</h1>
            <p className="text-xs leading-relaxed text-[#9aa6c4]">{this.state.message}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0]"
              >
                Reload Nova
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('nova.nextgen.ai.v5');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="rounded-xl border border-[#243052] px-4 py-2 text-xs font-semibold text-[#cbd5e1] hover:bg-[#171f36]"
              >
                Reset Local Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

// Register lightweight offline service worker when supported in production
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
