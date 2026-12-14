import { Component } from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import Button from './Button';

/**
 * Isolates unexpected render/chunk errors to the current page or tab so navigation and the rest of the app
 * keep working instead of showing a blank white screen. Automatically resets when resetKey changes.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div role="alert" className="mx-auto my-6 max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 inline-flex rounded-full bg-rose-50 p-3">
          <AlertTriangle className="size-6 text-rose-600" aria-hidden />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          {this.props.title || 'This section ran into an unexpected error'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Other pages and navigation still work normally. Try reloading this view or returning home.
        </p>
        {error?.message && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-rose-700 break-words">
            {error.message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button
            size="sm"
            icon={RotateCw}
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </Button>
          {this.props.showHome && (
            <Button
              size="sm"
              variant="secondary"
              icon={Home}
              onClick={() => {
                this.setState({ error: null });
                window.location.assign('/');
              }}
            >
              Dashboard
            </Button>
          )}
        </div>
      </div>
    );
  }
}
