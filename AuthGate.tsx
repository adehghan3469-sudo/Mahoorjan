import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Sprout, Sun, Moon, ShieldCheck, Layers, CloudSun, LogIn, Download, FileCode2 } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

interface AuthGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ theme, onToggleTheme }) => {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setError('پنجره ورود گوگل بسته شد. برای ادامه مجدداً تلاش کنید.');
      } else if (msg.includes('popup-blocked')) {
        setError('مرورگر اجازه باز شدن پنجره ورود را نداد. لطفاً Popup را مجاز کنید.');
      } else {
        setError('خطا در ورود با حساب گوگل. لطفاً اتصال اینترنت خود را بررسی کنید.');
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <span className="text-lg font-bold tracking-tight">ماهور</span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">ترسیم پلیگون مزرعه</span>
          <span className="whitespace-nowrap shrink-0">هواشناسی کشاورزی</span>
          <span className="whitespace-nowrap shrink-0">پرونده مزرعه من</span>
          <span className="whitespace-nowrap shrink-0">پایش ماهواره‌ای NDVI</span>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="تغییر تم روشن و تیره"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            ورود با حساب گوگل
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            دفتر فنی مهندسی و مشاوره کشاورزی ماهور · سامانه ابری پایش هوشمند مزارع
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold leading-tight text-slate-900 dark:text-white [text-wrap:balance]">
            مدیریت دقیق مزرعه از ترسیم نقشه تا پایش ماهواره‌ای اثر سمپاشی و کوددهی
          </h1>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
            مرز قطعات زراعی و باغی خود را روی تصاویر ماهواره‌ای ترسیم کنید، داده‌های زنده هواشناسی
            کشاورزی و پنجره سمپاشی را با تقویم شمسی رصد کنید و اثر واقعی هر نوبت کوددهی، سمپاشی و
            تقویتی را در شاخص سبزینگی NDVI ببینید.
          </p>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>ترسیم دقیق ماهواره‌ای</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                ذخیره ابری پلیگون مزارع در فضای امن کاربری و محاسبه خودکار مساحت به هکتار.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <CloudSun className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>هواشناسی کشاورزی</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                دمای و رطوبت خاک در سه عمق، تبخیر و تعرق مرجع ET0، تجمع GDD و هشدار پنجره سمپاشی.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>سنجش اثر عملیات</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                مقایسه نموداری و نقشه‌ای سبزینگی قبل و بعد از تاریخ کاشت، کوددهی و محلول‌پاشی.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-6">
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                ورود به پرونده ابری مزارع ماهور
              </h2>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                تمام پلیگون‌های مزرعه، سوابق کاشت، سمپاشی، کوددهی و گزارش‌های سبزینگی با حساب گوگل شما
                در پایگاه داده ابری Firebase همگام‌سازی می‌شوند تا از گوشی و رایانه به آن‌ها دسترسی داشته باشید.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 px-4 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'در حال اتصال به گوگل...' : 'ورود با حساب گوگل (Google Sign-In)'}</span>
            </button>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                پس از ورود، می‌توانید روی نقشه ماهواره‌ای قطعه خود را ترسیم کنید یا با یک کلیک مزرعه
                نمونه دشت قزوین را برای آزمایش امکانات بارگذاری نمایید.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href="/api/export/source-zip"
                  download="mahour-agri-source.zip"
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>دانلود کد کامل (ZIP)</span>
                </a>
                <a
                  href="/api/export/standalone-html"
                  download="mahour-agri-standalone.html"
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>دانلود فایل تکی (HTML)</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
