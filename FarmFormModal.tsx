import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { LatLngPoint } from '../types';
import {
  calculateCentroid,
  calculatePolygonAreaHectares,
  calculatePolygonPerimeterMeters,
} from '../utils/geo';
import { formatJalaliLong, toPersianDigits, todayIso } from '../utils/jalali';
import { JalaliDatePicker } from './JalaliDatePicker';

interface FarmFormModalProps {
  polygon: LatLngPoint[];
  onCancel: () => void;
  onSubmit: (data: {
    name: string;
    region: string;
    cropType: string;
    cultivar: string;
    irrigationType: string;
    plantingDate: string;
    polygon: LatLngPoint[];
    centroid: LatLngPoint;
    areaHectares: number;
    perimeterMeters: number;
  }) => Promise<void>;
}

const CROP_PRESETS = [
  'گندم آبی',
  'گندم دیم',
  'جو',
  'ذرت علوفه‌ای',
  'کلزا',
  'پسته',
  'زعفران',
  'سیب‌زمینی',
  'یونجه',
  'باغ مرکبات / سیب',
];

const IRRIGATION_OPTIONS = [
  'آبیاری قطره‌ای / تیپ',
  'آبیاری بارانی',
  'آبیاری غرقابی / جوی و پشته',
  'دیم (وابسته به بارش)',
];

export const FarmFormModal: React.FC<FarmFormModalProps> = ({
  polygon,
  onCancel,
  onSubmit,
}) => {
  const areaHa = calculatePolygonAreaHectares(polygon);
  const perimeterM = calculatePolygonPerimeterMeters(polygon);
  const centroid = calculateCentroid(polygon);

  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [cropType, setCropType] = useState('گندم آبی');
  const [cultivar, setCultivar] = useState('');
  const [irrigationType, setIrrigationType] = useState(IRRIGATION_OPTIONS[0]);
  const [plantingDate, setPlantingDate] = useState(todayIso());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('لطفاً نام قطعه یا مزرعه را وارد کنید.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        region: region.trim() || 'ثبت‌شده روی نقشه',
        cropType,
        cultivar: cultivar.trim() || 'معمول منطقه',
        irrigationType,
        plantingDate,
        polygon,
        centroid,
        areaHectares: areaHa,
        perimeterMeters: perimeterM,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره مزرعه');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              تکمیل پرونده مزرعه جدید
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              مساحت محاسبه‌شده: {toPersianDigits(areaHa)} هکتار · محیط: {toPersianDigits(perimeterM)} متر
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="بستن"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                نام قطعه / مزرعه
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: مزرعه شمالی چاه عمیق"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                منطقه / شهرستان / روستا
              </label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="مثلاً: دشت قزوین"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                نوع محصول زراعی / باغی
              </label>
              <select
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {CROP_PRESETS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                رقم بذر یا نهال
              </label>
              <input
                type="text"
                value={cultivar}
                onChange={(e) => setCultivar(e.target.value)}
                placeholder="مثلاً: پیشگام، میهن، احمدآقایی"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                سیستم آبیاری
              </label>
              <select
                value={irrigationType}
                onChange={(e) => setIrrigationType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {IRRIGATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <JalaliDatePicker
                id="new-farm-planting-date"
                label="تاریخ کاشت (تقویم شمسی)"
                value={plantingDate}
                onChange={setPlantingDate}
              />
              <p className="text-[11px] text-slate-400 mt-1">
                معادل: {formatJalaliLong(plantingDate)}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'در حال ثبت...' : 'ذخیره در مزرعه من'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
