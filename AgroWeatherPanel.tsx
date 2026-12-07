import React from 'react';
import {
  Wind,
  Droplets,
  Thermometer,
  Sun,
  CloudRain,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import type { AgroWeatherData, Farm } from '../types';
import {
  formatJalaliShort,
  formatJalaliWeekday,
  toPersianDigits,
} from '../utils/jalali';

interface AgroWeatherPanelProps {
  farm: Farm | null;
  weather: AgroWeatherData | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

function sprayStatusDisplay(status: 'optimal' | 'caution' | 'unsafe') {
  if (status === 'optimal') {
    return {
      label: 'مناسب سمپاشی',
      textColor: 'text-emerald-700 dark:text-emerald-400',
      surface: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
      icon: CheckCircle2,
    };
  }
  if (status === 'caution') {
    return {
      label: 'احتیاط در سمپاشی',
      textColor: 'text-amber-700 dark:text-amber-400',
      surface: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
      icon: AlertTriangle,
    };
  }
  return {
    label: 'نامناسب برای سمپاشی',
    textColor: 'text-rose-700 dark:text-rose-400',
    surface: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900',
    icon: ShieldAlert,
  };
}

export const AgroWeatherPanel: React.FC<AgroWeatherPanelProps> = ({
  farm,
  weather,
  loading,
  error,
  onRefresh,
}) => {
  if (!farm) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          برای مشاهده داده‌های هواشناسی کشاورزی، ابتدا یک مزرعه را انتخاب یا ترسیم کنید.
        </p>
      </div>
    );
  }

  if (loading && !weather) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !weather) {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-6 flex items-center justify-between gap-4">
        <p className="text-sm text-rose-700 dark:text-rose-300">
          {error || 'دریافت داده‌های هواشناسی کشاورزی انجام نشد.'}
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تلاش مجدد</span>
        </button>
      </div>
    );
  }

  const sprayInfo = sprayStatusDisplay(weather.advisories.sprayingStatus);
  const SprayIcon = sprayInfo.icon;

  return (
    <div className="space-y-6">
      {/* Header Metadata & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            هواشناسی کشاورزی اختصاصی · {farm.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            مختصات مرکز قطعه:{' '}
            <span dir="ltr" className="font-mono-tabular">
              {weather.location.lat.toFixed(4)}, {weather.location.lng.toFixed(4)}
            </span>
            {typeof weather.location.elevation === 'number' && (
              <>
                {' · '}ارتفاع از سطح دریا: {toPersianDigits(Math.round(weather.location.elevation))} متر
              </>
            )}
            {' · '}دمای پایه رشد ({farm.cropType}): {toPersianDigits(weather.advisories.baseTempC)}°C
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>بروزرسانی ایستگاه اقلیمی</span>
        </button>
      </div>

      {/* Spraying Window & Agro-Risk Advisory Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`lg:col-span-2 rounded-xl border p-4 ${sprayInfo.surface}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className={`flex items-center gap-2 text-sm font-bold ${sprayInfo.textColor}`}>
                <SprayIcon className="w-4 h-4 shrink-0" />
                <span>پنجره سمپاشی اکنون: {sprayInfo.label}</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {weather.advisories.sprayingReason}
              </p>
            </div>
            <div className="text-left text-xs tabular-nums text-slate-700 dark:text-slate-300 shrink-0 space-y-0.5">
              <div>باد: {toPersianDigits(weather.current.windSpeed)} km/h</div>
              <div>تندباد: {toPersianDigits(weather.current.windGusts)} km/h</div>
              <div>رطوبت: {toPersianDigits(weather.current.humidity)}٪</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            هشدارهای تنش اقلیمی ۷۲ ساعت آینده
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">خطر سرمازدگی (&le; ۲°C):</span>
              <span
                className={`font-semibold ${
                  weather.advisories.frostRisk
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {weather.advisories.frostRisk ? 'هشدار فعال' : 'ایمن'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">تنش گرمایی (&ge; ۳۵°C):</span>
              <span
                className={`font-semibold ${
                  weather.advisories.heatStressRisk
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {weather.advisories.heatStressRisk ? 'احتمال تنش' : 'نرمال'}
              </span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">کسری آب ۳ روزه (ET0 - بارش):</span>
              <span className="font-semibold text-sky-700 dark:text-sky-400">
                {toPersianDigits(weather.advisories.irrigationNeedMm)} میلی‌متر
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Key Agro-Meteorology Telemetry Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>دمای هوا و نقطه شبنم</span>
            <Thermometer className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.temperature)}°C
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            نقطه شبنم: {toPersianDigits(weather.current.dewPoint)}°C
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تبخیر و تعرق مرجع (ET0)</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.et0Today)} <span className="text-xs font-normal text-slate-400">mm/day</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            رطوبت نسبی هوا: {toPersianDigits(weather.current.humidity)}٪
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>درجه-روز رشد تجمعی (GDD)</span>
            <Sun className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.advisories.cumulativeGdd)} <span className="text-xs font-normal text-slate-400">GDD</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            از کاشت ({formatJalaliShort(farm.plantingDate)})
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تابش خورشیدی و باد</span>
            <Wind className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.solarRadiation)} <span className="text-xs font-normal text-slate-400">W/m²</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            سرعت باد: {toPersianDigits(weather.current.windSpeed)} km/h
          </div>
        </div>
      </div>

      {/* Soil Temperature & Moisture Profile Across Depths */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            پروفیل دمای خاک در عمق ریشه
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">سطح خاک (۰ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp0cm)} °C
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">عمق بستر بذر (۶ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp6cm)} °C
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">عمق توسعه ریشه (۱۸ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp18cm)} °C
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            رطوبت حجمی خاک (پایش نیاز آبیاری)
          </h3>
          <div className="space-y-3 pt-1">
            {[
              { label: 'لایه سطحی (۰ تا ۱ سانتی‌متر)', val: weather.current.soilMoisture0_1 },
              { label: 'لایه بستر بذر (۱ تا ۳ سانتی‌متر)', val: weather.current.soilMoisture1_3 },
              { label: 'منطقه ریشه فعال (۳ تا ۹ سانتی‌متر)', val: weather.current.soilMoisture3_9 },
            ].map((layer) => (
              <div key={layer.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{layer.label}</span>
                  <span className="font-mono-tabular font-semibold text-sky-700 dark:text-sky-400">
                    {toPersianDigits(layer.val)}٪
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 dark:bg-sky-500 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(4, layer.val * 2))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 24-Hour Spraying Windows Timeline */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ساعات طلایی سمپاشی و محلول‌پاشی (۲۴ ساعت آینده)
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ارزیابی بر اساس باد، تندباد، رطوبت و بارش
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
          {weather.hourlySpraying.map((slot) => {
            const st = sprayStatusDisplay(slot.status);
            return (
              <div
                key={slot.time}
                className={`rounded-lg border p-2 text-center space-y-1 ${st.surface}`}
              >
                <div className="text-xs font-mono-tabular font-bold text-slate-900 dark:text-white">
                  {toPersianDigits(slot.hourLabel)}
                </div>
                <div className={`text-[11px] font-semibold ${st.textColor}`}>
                  {slot.status === 'optimal' ? 'مناسب' : slot.status === 'caution' ? 'احتیاط' : 'نامناسب'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  {toPersianDigits(slot.windSpeed)} km/h
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {toPersianDigits(slot.temp)}°
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-Day Jalali Forecast Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            پیش‌بینی ۷ روزه هواشناسی کشاورزی (تقویم شمسی)
          </h3>
          <CloudRain className="w-4 h-4 text-slate-400" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">روز و تاریخ شمسی</th>
                <th className="py-3 px-4 font-semibold">دما (کمینه / بیشینه)</th>
                <th className="py-3 px-4 font-semibold">بارش و احتمال</th>
                <th className="py-3 px-4 font-semibold">حداکثر باد</th>
                <th className="py-3 px-4 font-semibold">ET0</th>
                <th className="py-3 px-4 font-semibold">GDD روزانه</th>
                <th className="py-3 px-4 font-semibold">دمای خاک ۶ سانت</th>
                <th className="py-3 px-4 font-semibold">وضعیت سمپاشی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {weather.daily.map((day) => {
                const st = sprayStatusDisplay(day.sprayStatus);
                return (
                  <tr
                    key={day.date}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-900 dark:text-white tabular-nums">
                      {formatJalaliWeekday(day.date)} · {formatJalaliShort(day.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                      <span className="text-sky-700 dark:text-sky-400">{toPersianDigits(day.tempMin)}°</span>
                      {' / '}
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">{toPersianDigits(day.tempMax)}°</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.precipSum)} mm · {toPersianDigits(day.precipProbMax)}٪
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.windSpeedMax)} km/h
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.et0)} mm
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                      +{toPersianDigits(day.gdd)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.soilTemp6cm)}°C
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap font-semibold ${st.textColor}`}>
                      {st.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
