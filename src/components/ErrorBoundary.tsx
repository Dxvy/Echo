import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Rendered instead of the children once they have thrown */
  fallback: ReactNode;
  onError?: (error: unknown) => void;
}

interface ErrorBoundaryState {
  failed: boolean;
}

// Contains a rendering error (or a lazy chunk that failed to load) instead of letting React
// unmount the whole app into a blank page. React only offers this as a class component.
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError?.(error);
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
