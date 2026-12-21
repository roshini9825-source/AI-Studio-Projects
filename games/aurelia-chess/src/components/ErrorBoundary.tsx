import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let friendly = 'Something went wrong while running Aurelia Chess.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error.includes('Quota exceeded')
          ? 'Daily database quota has been reached. Please try again after midnight Pacific, or continue with Local 2-Player.'
          : 'A sync or permission error occurred while updating the match.';
      }
    } catch {
      if (error.message) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#18120e] p-6 text-[#f3eadc]">
        <div className="w-full max-w-md rounded-xl border border-[#d0a85c]/30 bg-[#221a15] p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#e6c57f]">Session interrupted</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#c6b8a2]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#d0a85c] px-6 py-2.5 text-sm font-semibold text-[#1a130e] transition-colors hover:bg-[#e3be76]"
          >
            Reload game
          </button>
        </div>
      </div>
    );
  }
}
