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

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F9F7F3] p-6 text-stone-900">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-lg">
            <div className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              <h1 className="font-serif text-xl font-bold">Помилка підключення або даних</h1>
            </div>
            <p className="mt-3 text-sm text-stone-600">
              Сталася помилка під час роботи з базою даних. Спробуйте перезавантажити інтерфейс.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-bold text-white hover:bg-stone-800"
            >
              <RotateCcw className="h-4 w-4" />
              Спробувати ще раз
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
