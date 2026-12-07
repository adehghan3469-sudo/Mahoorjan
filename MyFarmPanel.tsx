import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Sprout,
  SprayCan,
  FlaskConical,
  Sparkles,
  Droplets,
  ClipboardList,
  Satellite,
} from 'lucide-react';
import type { Farm, FarmOperation, OperationCategory } from '../types';
import { formatJalaliLong, formatJalaliShort, toPersianDigits, todayIso } from '../utils/jalali';
import { JalaliDatePicker } from './JalaliDatePicker';

interface MyFarmPanelProps {
  farm: Farm | null;
  operations: FarmOperation[];
  loadingOps: boolean;
  onAddOperation: (op: {
    type: OperationCategory;
    title: string;
    materialName: string;
    dosage: string;
    performedAt: string;
    notes: string;
  }) => Promise<void>;
  onDeleteOperation: (opId: string) => Promise<void>;
  onUpdatePlantingDate: (isoDate: string) => Promise<void>;
  onEditPolygon: () => void;
  onDeleteFarm: (farmId: string) => Promise<void>;
  onOpenNdviTab: () => void;
  onStartDrawFarm: () => void;
}

export const OPERATION_META: Record<
  OperationCategory,
  { label: string; colorClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  planting: {
    label: 'کاشت',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
    icon: Sprout,
  },
  spraying: {
    label: 'سمپاشی',
    colorClass: 'text-rose-700 dark:text-rose-400',
    icon: SprayCan,
  },
  fertilizing: {
    label: 'کوددهی',
    colorClass: 'text-amber-700 dark:text-amber-400',
    icon: FlaskConical,
  },
  biostimulant: {
    label: 'تقویتی و محرک رشد',
    colorClass: 'text-sky-700 dark:text-sky-400',
    icon: Sparkles,
  },
  irrigation: {
    label: 'آبیاری',
    colorClass: 'text-cyan-700 dark:text-cyan-400',
    icon: Droplets,
  },
  other: {
    label: 'سایر عملیات',
    colorClass: 'text-slate-600 dark:text-slate-400',
    icon: ClipboardList,
  },
};

const QUICK_INPUT_SUGGESTIONS: Record<OperationCategory, Array<{ title: string; material: string; dosage: string }>> = {
  planting: [
    { title: 'کاشت بذر گواهی‌شده', material: 'بذر ضدعفونی شده با قارچ‌کش', dosage: '۲۰۰ کیلوگرم در هکتار' },
  ],
  spraying: [
    { title: 'سمپاشی علف‌کش مزرعه', material: 'علف‌کش انتخابی پهن‌برگ و نازک‌برگ', dosage: '۱.۲ لیتر در هکتار' },
    { title: 'مبارزه با آفات مکنده / سن', material: 'حشره‌کش سیستمیک دلتامترین / ایمیداکلوپراید', dosage: '۰.۵ لیتر در هکتار' },
  ],
  fertilizing: [
    { title: 'سرک ازت (کوددهی نوبت اول)', material: 'اوره ۴۶٪ گرانوله', dosage: '۱۰۰ کیلوگرم در هکتار' },
    { title: 'کودآبیاری پتاسیم و فسفر', material: 'کود کامل ۲۰-۲۰-۲۰ + سولفات پتاسیم', dosage: '۲۵ کیلوگرم در هکتار' },
  ],
  biostimulant: [
    { title: 'محلول‌پاشی تقویتی ضدتنش', material: 'آمینواسید + جلبک دریایی آسکوفیلوم', dosage: '۲ لیتر در هکتار' },
    { title: 'محلول‌پاشی ریزمغذی روی و بر', material: 'کلات روی + اسید بوریک + جلبک', dosage: '۲.۵ کیلوگرم در هکتار' },
  ],
  irrigation: [
    { title: 'نوبت آبیاری کامل قطعه', material: 'آب چاه / شبکه آبیاری', dosage: '۳۵ میلی‌متر' },
  ],
  other: [
    { title: 'سله‌شکنی و خاک‌ورزی سطحی', material: 'کولتیواتور / روتیواتور', dosage: 'سراسر قطعه' },
  ],
};

export const MyFarmPanel: React.FC<MyFarmPanelProps> = ({
  farm,
  operations,
  loadingOps,
  onAddOperation,
  onDeleteOperation,
  onUpdatePlantingDate,
  onEditPolygon,
  onDeleteFarm,
  onOpenNdviTab,
  onStartDrawFarm,
}) => {
  const [filterType, setFilterType] = useState<OperationCategory | 'all'>('all');
  const [opType, setOpType] = useState<OperationCategory>('fertilizing');
  const [title, setTitle] = useState('');
  const [materialName, setMaterialName] = useState('');
  const [dosage, setDosage] = useState('');
  const [performedAt, setPerformedAt] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteFarm, setConfirmDeleteFarm] = useState(false);
  const [editingPlantingDate, setEditingPlantingDate] = useState(false);

  const filteredOps = useMemo(() => {
    if (filterType === 'all') return operations;
    return operations.filter((o) => o.type === filterType);
  }, [operations, filterType]);

  if (!farm) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          هنوز مزرعه‌ای در بخش «مزرعه من» انتخاب نشده است
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          ابتدا مرز مزرعه خود را روی نقشه ماهواره‌ای ترسیم کنید تا پرونده زراعی، ثبت تاریخ کاشت و
          عملیات سمپاشی و کوددهی برایتان فعال شود.
        </p>
        <button
          type="button"
          onClick={onStartDrawFarm}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
        >
          شروع ترسیم اولین مزرعه
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('لطفاً عنوان عملیات انجام‌شده را وارد کنید.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onAddOperation({
        type: opType,
        title: title.trim(),
        materialName: materialName.trim(),
        dosage: dosage.trim(),
        performedAt,
        notes: notes.trim(),
      });
      setTitle('');
      setMaterialName('');
      setDosage('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ثبت عملیات');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Farm Profile Summary Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {farm.name}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 tabular-nums">
              <span>{farm.region}</span>
              <span aria-hidden="true">·</span>
              <span>محصول: {farm.cropType} ({farm.cultivar})</span>
              <span aria-hidden="true">·</span>
              <span>مساحت: {toPersianDigits(farm.areaHectares)} هکتار</span>
              <span aria-hidden="true">·</span>
              <span>{farm.irrigationType}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenNdviTab}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Satellite className="w-3.5 h-3.5" />
              <span>مشاهده اثر عملیات در ماهواره</span>
            </button>

            <button
              type="button"
              onClick={onEditPolygon}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>اصلاح مرز پلیگون</span>
            </button>

            {!confirmDeleteFarm ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteFarm(true)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDeleteFarm(farm.id)}
                  className="px-3 py-2 text-xs font-semibold rounded-lg bg-rose-700 text-white hover:bg-rose-800 whitespace-nowrap"
                >
                  تأیید حذف قطعی
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteFarm(false)}
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                >
                  لغو
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-500 dark:text-slate-400">تاریخ کاشت ثبت‌شده:</span>
            {!editingPlantingDate ? (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatJalaliLong(farm.plantingDate)} ({formatJalaliShort(farm.plantingDate)})
                </span>
                <button
                  type="button"
                  onClick={() => setEditingPlantingDate(true)}
                  className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                >
                  ویرایش تاریخ کاشت
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-44">
                  <JalaliDatePicker
                    value={farm.plantingDate}
                    onChange={async (iso) => {
                      await onUpdatePlantingDate(iso);
                      setEditingPlantingDate(false);
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPlantingDate(false)}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  بستن
                </button>
              </div>
            )}
          </div>

          <div className="text-slate-500 dark:text-slate-400 tabular-nums">
            کل عملیات ثبت‌شده: <strong className="text-slate-900 dark:text-white">{toPersianDigits(operations.length)}</strong> مورد
          </div>
        </div>
      </div>

      {/* Main Split: Log Operation Form + Operations History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form: Add New Operation */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              ثبت عملیات جدید مزرعه
            </h3>
            <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              ['spraying', 'fertilizing', 'biostimulant', 'irrigation', 'planting', 'other'] as OperationCategory[]
            ).map((cat) => {
              const meta = OPERATION_META[cat];
              const active = opType === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setOpType(cat)}
                  className={`py-2 px-2 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          {/* Quick Agronomic Presets */}
          {QUICK_INPUT_SUGGESTIONS[opType]?.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                انتخاب سریع الگوی رایج ماهور:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_INPUT_SUGGESTIONS[opType].map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => {
                      setTitle(preset.title);
                      setMaterialName(preset.material);
                      setDosage(preset.dosage);
                    }}
                    className="px-2.5 py-1 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                عنوان عملیات
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: محلول‌پاشی آمینواسید و روی"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  نام سم / کود / تقویتی
                </label>
                <input
                  type="text"
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="مثلاً: اوره ۴۶٪ یا آتلانتیس"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  دوز مصرف در هکتار
                </label>
                <input
                  type="text"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="مثلاً: ۲ لیتر در هکتار"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <JalaliDatePicker
              id="operation-date"
              label="تاریخ انجام عملیات (تقویم شمسی)"
              value={performedAt}
              onChange={setPerformedAt}
            />

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                توضیحات فنی و مشاهدات مزرعه
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="شرایط باد، مرحله رشد گیاه یا توصیه کارشناس..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors disabled:opacity-60"
            >
              {saving ? 'در حال ثبت در دفتر عملیات...' : 'ثبت عملیات در پرونده مزرعه'}
            </button>
          </form>
        </section>

        {/* Ledger: Operations History */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              دفتر تاریخچه عملیات زراعی
            </h3>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                  filterType === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                همه
              </button>
              {(['spraying', 'fertilizing', 'biostimulant', 'planting'] as OperationCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterType(cat)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      filterType === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {OPERATION_META[cat].label}
                  </button>
                )
              )}
            </div>
          </div>

          {loadingOps ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 animate-pulse"
                />
              ))}
            </div>
          ) : filteredOps.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              هنوز عملیاتی در این دسته‌بندی ثبت نشده است. از فرم کنار صفحه اولین عملیات را ثبت کنید.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredOps.map((op) => {
                const meta = OPERATION_META[op.type] || OPERATION_META.other;
                const OpIcon = meta.icon;
                return (
                  <div
                    key={op.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`flex items-center gap-1 text-xs font-semibold ${meta.colorClass}`}>
                          <OpIcon className="w-3.5 h-3.5" />
                          <span>{meta.label}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {op.title}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 tabular-nums">
                        <span>تاریخ اجرا: {formatJalaliLong(op.performedAt)}</span>
                        {op.materialName && op.materialName !== '—' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>ترکیب: {op.materialName}</span>
                          </>
                        )}
                        {op.dosage && op.dosage !== '—' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>دوز: {op.dosage}</span>
                          </>
                        )}
                      </div>

                      {op.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                          {op.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteOperation(op.id)}
                      title="حذف عملیات"
                      aria-label="حذف عملیات"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
