import { Component, type ReactNode } from 'react';
import { logError } from '../services/logger';

export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { logError('ui', err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="page empty">
        <h2>Something went wrong</h2>
        <p>{this.state.err.message}</p>
        <p className="small">Your saved progress is safe. </p>
        <a className="btn primary" href="#/" onClick={() => this.setState({ err: null })}>Back to home</a>
      </div>
    );
  }
}
