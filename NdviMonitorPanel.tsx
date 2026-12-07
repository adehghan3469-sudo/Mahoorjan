import React, { useMemo, useState } from 'react';
import {
  Satellite,
  TrendingUp,
  TrendingDown,
  Minus,
  MapPin,
} from 'lucide-react';
import type { Farm, FarmOperation, NdviAnalysisResult } from '../types';
import { formatJalaliLong, formatJalaliShort, toPersianDigits } from '../utils/jalali';
import { ndviToColor, ndviToLabel } from '../utils/geo';
import { OPERATION_META } from './MyFarmPanel';

interface NdviMonitorPanelProps {
  farm: Farm | null;
  operations: FarmOperation[];
  ndviData: NdviAnalysisResult | null;
  loading: boolean;
  onSelectPassDate: (isoDate: string) => void;
  onShowOnMap: () => void;
}

export const NdviMonitorPanel: React.FC<NdviMonitorPanelProps> = ({
  farm,
  operations,
  ndviData,
  loading,
  onSelectPassDate,
  onShowOnMap,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartDimensions = {
    width: 780,
    height: 270,
    padTop: 24,
    padBottom: 42,
    padLeft: 44,
    padRight: 20,
  };

  const chartLayout = useMemo(() => {
    if (!ndviData || ndviData.timeline.length === 0) return null;
    const pts = ndviData.timeline;
    const innerW =
      chartDimensions.width - chartDimensions.padLeft - chartDimensions.padRight;
    const innerH =
      chartDimensions.height - chartDimensions.padTop - chartDimensions.padBottom;

    const minMs = new Date(pts[0].date).getTime();
    const maxMs = new Date(pts[pts.length - 1].date).getTime();
    const spanMs = Math.max(86400000, maxMs - minMs);

    const xForDate = (isoDate: string) => {
      const ms = new Date(isoDate).getTime();
      const ratio = (ms - minMs) / spanMs;
      return chartDimensions.padLeft + Math.max(0, Math.min(1, ratio)) * innerW;
    };

    const yForNdvi = (val: number) => {
      const clamped = Math.max(0, Math.min(1, val));
      return chartDimensions.padTop + (1 - clamped) * innerH;
    };

    const linePath = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDate(p.date).toFixed(1)} ${yForNdvi(p.meanNdvi).toFixed(1)}`)
      .join(' ');

    const areaPath =
      linePath +
      ` L ${xForDate(pts[pts.length - 1].date).toFixed(1)} ${yForNdvi(0).toFixed(1)} L ${xForDate(pts[0].date).toFixed(1)} ${yForNdvi(0).toFixed(1)} Z`;

    const bandUpper = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDate(p.date).toFixed(1)} ${yForNdvi(p.maxNdvi).toFixed(1)}`)
      .join(' ');
    const bandLower = [...pts]
      .reverse()
      .map((p) => `L ${xForDate(p.date).toFixed(1)} ${yForNdvi(p.minNdvi).toFixed(1)}`)
      .join(' ');
    const bandPath = `${bandUpper} ${bandLower} Z`;

    const opMarkers = operations
      .filter((op) => {
        const ms = new Date(op.performedAt).getTime();
        return ms >= minMs - 2 * 86400000 && ms <= maxMs + 2 * 86400000;
      })
      .map((op) => ({
        op,
        x: xForDate(op.performedAt),
      }));

    return { pts, xForDate, yForNdvi, linePath, areaPath, bandPath, opMarkers, innerH };
  }, [ndviData, operations]);

  if (!farm) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          برای پایش سبزینگی ماهواره‌ای (NDVI) و بررسی اثر عملیات زراعی، ابتدا یک مزرعه انتخاب کنید.
        </p>
      </div>
    );
  }

  if (loading && !ndviData) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (!ndviData) return null;

  const activePoint =
    hoveredIdx !== null
      ? ndviData.timeline[hoveredIdx]
      : ndviData.timeline.find((t) => t.date === ndviData.selectedDate) ||
        ndviData.timeline[ndviData.timeline.length - 1];

  return (
    <div className="space-y-6">
      {/* Header & Direct Map Overlay Link */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            پایش ماهواره‌ای سبزینگی (NDVI) و اثر عملیات · {farm.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            منبع سنجش: {ndviData.satelliteSource} · تفکیک مکانی: {toPersianDigits(ndviData.resolutionMeters)} متر · تاریخ انتخابی: {formatJalaliLong(ndviData.selectedDate)}
          </p>
        </div>

        <button
          type="button"
          onClick={onShowOnMap}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>مشاهده لایه حرارتی روی نقشه ماهواره‌ای</span>
        </button>
      </div>

      {/* Summary Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">میانگین NDVI قطعه</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {ndviData.currentMeanNdvi.toFixed(3)}
            </span>
            <span
              className="w-2.5 h-2.5 rounded-sm inline-block"
              style={{ backgroundColor: ndviToColor(ndviData.currentMeanNdvi) }}
            />
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {ndviToLabel(ndviData.currentMeanNdvi)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">شاخص یکنواختی مزرعه</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {toPersianDigits(ndviData.uniformityScore)}٪
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            همگنی رشد بین پهنه‌های پلیگون
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">دامنه سبزینگی پهنه‌ها</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {activePoint.minNdvi.toFixed(2)} – {activePoint.maxNdvi.toFixed(2)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            پوشش ابر گذر: {toPersianDigits(activePoint.cloudCover)}٪
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">عملیات تحلیل‌شده</div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {toPersianDigits(ndviData.operationImpacts.length)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            کاشت، سمپاشی، کوددهی و تقویتی
          </div>
        </div>
      </div>

      {/* Interactive Time-Series Chart with Vertical Operation Markers */}
      {chartLayout && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                منحنی روند سبزینگی مزرعه و همبستگی با تاریخ عملیات زراعی
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                خطوط عمودی نشانگر تاریخ اجرای سمپاشی، کوددهی یا تقویتی روی تقویم شمسی هستند؛ روی نقاط نمودار کلیک کنید تا نقشه ماهواره‌ای آن تاریخ را ببینید.
              </p>
            </div>
            {activePoint && (
              <div className="text-xs font-mono-tabular text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5">
                {formatJalaliShort(activePoint.date)} · NDVI: {activePoint.meanNdvi.toFixed(3)}
              </div>
            )}
          </div>

          <div className="w-full overflow-x-auto" dir="ltr">
            <svg
              viewBox={`0 0 ${chartDimensions.width} ${chartDimensions.height}`}
              className="w-full min-w-[600px] h-auto select-none"
            >
              <defs>
                <linearGradient id="mahourNdviFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16a34a" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines */}
              {[0.2, 0.4, 0.6, 0.8].map((val) => {
                const y = chartLayout.yForNdvi(val);
                return (
                  <g key={val}>
                    <line
                      x1={chartDimensions.padLeft}
                      x2={chartDimensions.width - chartDimensions.padRight}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chartDimensions.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Min-Max Envelope Band */}
              <path
                d={chartLayout.bandPath}
                fill="#16a34a"
                fillOpacity="0.09"
              />

              {/* Area Under Mean Curve */}
              <path d={chartLayout.areaPath} fill="url(#mahourNdviFill)" />

              {/* Operation Vertical Markers */}
              {chartLayout.opMarkers.map(({ op, x }) => {
                const strokeColor =
                  op.type === 'fertilizing'
                    ? '#d97706'
                    : op.type === 'spraying'
                      ? '#e11d48'
                      : op.type === 'biostimulant'
                        ? '#0284c7'
                        : '#16a34a';
                return (
                  <g key={op.id}>
                    <line
                      x1={x}
                      x2={x}
                      y1={chartDimensions.padTop}
                      y2={chartDimensions.height - chartDimensions.padBottom}
                      stroke={strokeColor}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                    <circle cx={x} cy={chartDimensions.padTop} r={4} fill={strokeColor} />
                    <title>
                      {`${OPERATION_META[op.type].label}: ${op.title} (${formatJalaliShort(op.performedAt)})`}
                    </title>
                  </g>
                );
              })}

              {/* Main NDVI Curve */}
              <path
                d={chartLayout.linePath}
                fill="none"
                stroke="#16a34a"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Pass Data Points & X-Axis Labels */}
              {chartLayout.pts.map((pt, idx) => {
                const x = chartLayout.xForDate(pt.date);
                const y = chartLayout.yForNdvi(pt.meanNdvi);
                const isSelected = pt.date === ndviData.selectedDate;
                const isHovered = idx === hoveredIdx;
                return (
                  <g
                    key={pt.date}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onSelectPassDate(pt.date)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected || isHovered ? 6 : 3.5}
                      fill={isSelected ? '#15803d' : '#ffffff'}
                      stroke="#16a34a"
                      strokeWidth={2}
                    />
                    {idx % 2 === 0 && (
                      <text
                        x={x}
                        y={chartDimensions.height - 14}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                      >
                        {formatJalaliShort(pt.date)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Operation Marker Legend */}
          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
              <span>کاشت</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-600 inline-block" />
              <span>کوددهی</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-rose-600 inline-block" />
              <span>سمپاشی</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-600 inline-block" />
              <span>تقویتی و محرک رشد</span>
            </div>
          </div>
        </div>
      )}

      {/* Before-vs-After Operation Impact Analysis */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              ارزیابی اثر عملیات ثبت‌شده بر سبزینگی مزرعه (قبل و بعد از اجرا)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مقایسه میانگین NDVI پیش از تاریخ اجرا با پاسخ پوشش گیاهی در گذرهای ماهواره‌ای بعدی
            </p>
          </div>
          <Satellite className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
        </div>

        {ndviData.operationImpacts.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            هنوز عملیاتی برای مقایسه ثبت نشده است. در بخش «مزرعه من» تاریخ کاشت، سمپاشی یا کوددهی را ثبت کنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ndviData.operationImpacts.map((impact) => {
              const meta = OPERATION_META[impact.type] || OPERATION_META.other;
              const isPos = impact.verdict === 'positive';
              const isDeclining = impact.verdict === 'declining';

              return (
                <div
                  key={impact.operationId}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                        {' · '}
                        <span>{formatJalaliLong(impact.performedAt)}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {impact.title}
                      </div>
                      {impact.materialName && impact.materialName !== '—' && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          ترکیب مصرفی: {impact.materialName}
                        </div>
                      )}
                    </div>

                    <div
                      className={`flex items-center gap-1 text-xs font-mono-tabular font-bold shrink-0 ${
                        isPos
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isDeclining
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isPos ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : isDeclining ? (
                        <TrendingDown className="w-4 h-4" />
                      ) : (
                        <Minus className="w-4 h-4" />
                      )}
                      <span dir="ltr">
                        {impact.delta >= 0 ? '+' : ''}
                        {impact.delta.toFixed(3)} ({impact.percentChange >= 0 ? '+' : ''}
                        {impact.percentChange}٪)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">NDVI پیش از عملیات</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white text-sm">
                        {impact.ndviBefore.toFixed(3)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">NDVI پس از عملیات</span>
                      <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 text-sm">
                        {impact.ndviAfter.toFixed(3)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {impact.summaryText}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
