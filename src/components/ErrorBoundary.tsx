import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-[#0D0D10] p-6">
          <div className="max-w-sm w-full text-center space-y-4">
            <h1 className="font-display font-bold text-2xl tracking-tight">Something went wrong</h1>
            <p className="text-sm text-[#6B707A]">
              Your saved records are safe. Reload the app to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mono-btn-primary w-full min-h-[48px] rounded-full text-sm font-semibold cursor-pointer"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
