import { Component, type ErrorInfo, type ReactNode } from 'react';
import { GenericErrorView } from '../pages/SystemPages';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <GenericErrorView onRetry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
