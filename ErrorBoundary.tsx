import React from 'react';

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
    return {
      hasError: true,
      message: error.message || 'خطای غیرمنتظره رخ داد.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'خطا در ارتباط با پایگاه داده یا نمایش صفحه رخ داد.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'دسترسی امنیتی به این داده توسط قوانین پایگاه داده مسدود شد.';
      }
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 space-y-4 text-right">
            <h2 className="text-base font-bold text-rose-700 dark:text-rose-400">
              بروز خطا در سامانه ماهور
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
            >
              بارگذاری مجدد صفحه
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
