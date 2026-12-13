import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  label?: string;
  children: ReactNode;
}
interface State {
  error: Error | null;
}

/** Catches render errors so one broken panel does not blank the whole studio (audit F-15). */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.label ?? 'app'}]`, error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="m-4 max-w-xl rounded-md border border-rose-600/60 bg-rose-950/80 p-4 text-sm text-rose-100"
      >
        <p className="font-semibold">Something went wrong in {this.props.label ?? 'the studio'}.</p>
        <p className="mt-1 text-xs text-rose-200/80">
          Your work is autosaved. You can retry this panel or reload the page and restore your last session.
        </p>
        <pre className="mt-2 max-h-24 overflow-auto text-[11px] opacity-80">{this.state.error.message}</pre>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="rounded border border-rose-400/60 px-3 py-1 text-xs hover:bg-rose-900"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded border border-rose-400/60 px-3 py-1 text-xs hover:bg-rose-900"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
