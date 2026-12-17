import { Component, type ReactNode } from 'react';
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: undefined });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <h1>This page could not be drawn</h1>
        <p className="mt-3 max-w-prose text-mute">{this.state.error.message}</p>
        <p className="mt-2 text-mute">Your progress is safe. Go back to the dashboard, or reload the page.</p>
        <a className="btn btn-main mt-5" href="#dashboard" onClick={() => this.setState({ error: undefined })}>
          Open the dashboard
        </a>
      </div>
    );
  }
}
