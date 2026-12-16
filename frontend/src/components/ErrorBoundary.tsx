import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Непередбачена помилка застосунку.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-page p-6 text-ink">
          <div className="ui-panel w-full max-w-md p-6">
            <div className="flex items-center gap-2 text-bad">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h1 className="ui-heading text-lg">Сталася помилка інтерфейсу</h1>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-2">
              Непередбачена помилка під час відображення екрана. Спробуйте оновити інтерфейс.
            </p>
            {this.state.message && (
              <p className="mt-3 rounded-lg border border-hair bg-well px-3 py-2 font-mono text-xs text-ink-2 break-words">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ui-btn ui-btn-primary mt-5 w-full"
            >
              <RotateCcw className="h-4 w-4" />
              Перезавантажити сторінку
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
