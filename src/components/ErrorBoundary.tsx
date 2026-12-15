import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="pw-fallback-screen" role="alert">
          <div className="pw-fallback-card">
            <h1 className="pw-fallback-card__title">PIXELWORLD PAUSED</h1>
            <p className="pw-fallback-card__text">
              Something unexpected interrupted the room renderer. Reload to jump back into Yato&apos;s
              room.
            </p>
            <button
              type="button"
              className="pixel-btn pixel-btn--accent"
              onClick={() => window.location.reload()}
            >
              Reload PixelWorld ↻
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
