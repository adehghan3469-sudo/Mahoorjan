import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PERSIAN_MONTHS,
  formatJalaliShort,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  toGregorian,
  toPersianDigits,
  todayIso,
} from '../utils/jalali';

interface JalaliDatePickerProps {
  value: string; // YYYY-MM-DD (Gregorian ISO)
  onChange: (isoDate: string) => void;
  label?: string;
  id?: string;
}

const WEEKDAY_INITIALS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  label,
  id,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedJalali = useMemo(() => isoToJalali(value || todayIso()), [value]);
  const [viewYear, setViewYear] = useState(selectedJalali.jy);
  const [viewMonth, setViewMonth] = useState(selectedJalali.jm);

  useEffect(() => {
    setViewYear(selectedJalali.jy);
    setViewMonth(selectedJalali.jm);
  }, [selectedJalali.jy, selectedJalali.jm]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const monthDays = useMemo(() => {
    const daysCount = jalaliMonthLength(viewYear, viewMonth);
    const { gy, gm, gd } = toGregorian(viewYear, viewMonth, 1);
    const firstDayJs = new Date(gy, gm - 1, gd).getDay(); // 0=Sun..6=Sat
    // Convert JS getDay() to Persian week index where 0=Shanbe (Sat), 1=Yekshanbe (Sun)...
    const persianOffset = (firstDayJs + 1) % 7;

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < persianOffset; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysCount; d++) {
      cells.push({ day: d, iso: jalaliToIso(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const today = todayIso();

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition-colors"
      >
        <span className="tabular-nums font-medium">
          {formatJalaliShort(value || today)}
        </span>
        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 right-0 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="ماه قبل"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {PERSIAN_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
            </div>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="ماه بعد"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1 text-center">
            {WEEKDAY_INITIALS.map((wd) => (
              <div
                key={wd}
                className="text-[11px] font-medium text-slate-400 dark:text-slate-500 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {monthDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty_${idx}`} className="h-8" />;
              }
              const isSelected = cell.iso === value;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso!);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-emerald-700 text-white font-semibold'
                      : isToday
                        ? 'border border-emerald-600 text-emerald-700 dark:text-emerald-400 font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {toPersianDigits(cell.day)}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              انتخاب امروز ({formatJalaliShort(today)})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
