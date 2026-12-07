import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Sprout,
  Sun,
  Moon,
  LogOut,
  Plus,
  MapPin,
  CloudSun,
  ClipboardList,
  Satellite,
  Pentagon,
  Download,
  FileCode2,
} from 'lucide-react';
import { auth } from './firebase';
import {
  addFarmOperationInFirestore,
  createFarmInFirestore,
  deleteFarmInFirestore,
  deleteFarmOperationInFirestore,
  ensureUserProfile,
  loadFarmOperations,
  loadUserFarms,
  seedSampleFarmForUser,
  updateFarmPlantingDateInFirestore,
  updateFarmPolygonInFirestore,
} from './services/firestoreService';
import type {
  AgroWeatherData,
  Farm,
  FarmOperation,
  LatLngPoint,
  NdviAnalysisResult,
  OperationCategory,
  UserProfile,
} from './types';
import {
  calculateCentroid,
  calculatePolygonAreaHectares,
  calculatePolygonPerimeterMeters,
  ndviToColor,
} from './utils/geo';
import { formatJalaliLong, formatJalaliShort, toPersianDigits, todayIso } from './utils/jalali';
import { AuthGate } from './components/AuthGate';
import { SatelliteMap } from './components/SatelliteMap';
import { FarmFormModal } from './components/FarmFormModal';
import { MyFarmPanel } from './components/MyFarmPanel';
import { AgroWeatherPanel } from './components/AgroWeatherPanel';
import { NdviMonitorPanel } from './components/NdviMonitorPanel';

type ActiveTab = 'map' | 'myfarm' | 'weather' | 'ndvi';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mahour_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [farms, setFarms] = useState<Farm[]>([]);
  const [loadingFarms, setLoadingFarms] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');

  const [mapMode, setMapMode] = useState<'view' | 'draw' | 'edit'>('view');
  const [pendingPolygon, setPendingPolygon] = useState<LatLngPoint[] | null>(null);

  const [operations, setOperations] = useState<FarmOperation[]>([]);
  const [loadingOps, setLoadingOps] = useState(false);

  const [weather, setWeather] = useState<AgroWeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [ndviData, setNdviData] = useState<NdviAnalysisResult | null>(null);
  const [loadingNdvi, setLoadingNdvi] = useState(false);
  const [showNdviOverlay, setShowNdviOverlay] = useState(false);

  // Sync dark class on html element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('mahour_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const selectedFarm = farms.find((f) => f.id === selectedFarmId) || null;

  const refreshFarms = useCallback(async (uid: string) => {
    setLoadingFarms(true);
    try {
      const list = await loadUserFarms(uid);
      setFarms(list);
      setSelectedFarmId((prev) => {
        if (prev && list.some((f) => f.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } finally {
      setLoadingFarms(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      refreshFarms(user.id);
    } else if (!user) {
      setFarms([]);
      setSelectedFarmId(null);
      setOperations([]);
      setWeather(null);
      setNdviData(null);
    }
  }, [authReady, user, refreshFarms]);

  const loadWeather = useCallback(async (farm: Farm) => {
    setLoadingWeather(true);
    setWeatherError(null);
    try {
      const params = new URLSearchParams({
        lat: String(farm.centroid.lat),
        lng: String(farm.centroid.lng),
        crop: farm.cropType,
        plantingDate: farm.plantingDate,
      });
      const res = await fetch(`/api/agro-weather?${params.toString()}`);
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'خطا در دریافت هواشناسی');
      }
      const data = (await res.json()) as AgroWeatherData;
      setWeather(data);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'خطا در دریافت هواشناسی');
    } finally {
      setLoadingWeather(false);
    }
  }, []);

  const computeNdvi = useCallback(
    async (farm: Farm, ops: FarmOperation[], passDate?: string) => {
      setLoadingNdvi(true);
      try {
        const res = await fetch('/api/ndvi/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            farm,
            operations: ops,
            requestedDate: passDate,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as NdviAnalysisResult;
          setNdviData(data);
        }
      } finally {
        setLoadingNdvi(false);
      }
    },
    []
  );

  // Load operations, weather, and NDVI when selectedFarm changes
  useEffect(() => {
    if (!selectedFarm || !user) {
      setOperations([]);
      setWeather(null);
      setNdviData(null);
      return;
    }
    let cancelled = false;
    setLoadingOps(true);

    loadWeather(selectedFarm);

    loadFarmOperations(selectedFarm.id, user.id)
      .then((ops) => {
        if (cancelled) return;
        setOperations(ops);
        computeNdvi(selectedFarm, ops);
      })
      .finally(() => {
        if (!cancelled) setLoadingOps(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFarm?.id, user?.id, loadWeather, computeNdvi]);

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleSeedSample = async () => {
    if (!user || seedingSample) return;
    setSeedingSample(true);
    try {
      const sampleFarm = await seedSampleFarmForUser(user.id);
      setFarms((prev) => [sampleFarm, ...prev]);
      setSelectedFarmId(sampleFarm.id);
    } finally {
      setSeedingSample(false);
    }
  };

  const handleCreateFarm = async (payload: {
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
  }) => {
    if (!user) return;
    const newFarm = await createFarmInFirestore(user.id, payload);
    setFarms((prev) => [newFarm, ...prev]);
    setSelectedFarmId(newFarm.id);
    setPendingPolygon(null);
    setMapMode('view');
  };

  const handleUpdatePolygon = async (farmId: string, polygon: LatLngPoint[]) => {
    const centroid = calculateCentroid(polygon);
    const areaHectares = calculatePolygonAreaHectares(polygon);
    const perimeterMeters = calculatePolygonPerimeterMeters(polygon);

    await updateFarmPolygonInFirestore(
      farmId,
      polygon,
      centroid,
      areaHectares,
      perimeterMeters
    );

    const updatedFarm = farms.find((f) => f.id === farmId);
    if (updatedFarm) {
      const nextFarm: Farm = {
        ...updatedFarm,
        polygon,
        centroid,
        areaHectares,
        perimeterMeters,
        updatedAt: new Date().toISOString(),
      };
      setFarms((prev) => prev.map((f) => (f.id === farmId ? nextFarm : f)));
      loadWeather(nextFarm);
      computeNdvi(nextFarm, operations);
    }
  };

  const handleUpdatePlantingDate = async (isoDate: string) => {
    if (!selectedFarm) return;
    await updateFarmPlantingDateInFirestore(selectedFarm.id, isoDate);
    const nextFarm: Farm = {
      ...selectedFarm,
      plantingDate: isoDate,
      updatedAt: new Date().toISOString(),
    };
    setFarms((prev) => prev.map((f) => (f.id === selectedFarm.id ? nextFarm : f)));
    loadWeather(nextFarm);
    computeNdvi(nextFarm, operations);
  };

  const handleDeleteFarm = async (farmId: string) => {
    if (!user) return;
    await deleteFarmInFirestore(farmId, user.id);
    setFarms((prev) => {
      const next = prev.filter((f) => f.id !== farmId);
      setSelectedFarmId(next[0]?.id || null);
      return next;
    });
  };

  const handleAddOperation = async (op: {
    type: OperationCategory;
    title: string;
    materialName: string;
    dosage: string;
    performedAt: string;
    notes: string;
  }) => {
    if (!selectedFarm || !user) return;
    const createdOp = await addFarmOperationInFirestore(selectedFarm.id, user.id, op);
    const nextOps = [createdOp, ...operations].sort(
      (a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
    );
    setOperations(nextOps);

    let nextFarm = selectedFarm;
    if (op.type === 'planting') {
      nextFarm = { ...selectedFarm, plantingDate: createdOp.performedAt };
      setFarms((prev) => prev.map((f) => (f.id === selectedFarm.id ? nextFarm : f)));
    }
    computeNdvi(nextFarm, nextOps);
  };

  const handleDeleteOperation = async (opId: string) => {
    if (!selectedFarm) return;
    await deleteFarmOperationInFirestore(selectedFarm.id, opId);
    const nextOps = operations.filter((o) => o.id !== opId);
    setOperations(nextOps);
    computeNdvi(selectedFarm, nextOps);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-500">
        در حال اتصال به حساب ابری ماهور...
      </div>
    );
  }

  if (!user) {
    return <AuthGate theme={theme} onToggleTheme={toggleTheme} />;
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'map', label: 'نقشه و ترسیم', icon: MapPin },
    { id: 'myfarm', label: 'مزرعه من', icon: ClipboardList },
    { id: 'weather', label: 'هواشناسی کشاورزی', icon: CloudSun },
    { id: 'ndvi', label: 'پایش سبزینگی', icon: Satellite },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar (3-zone contract) */}
      <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-8 sticky top-0 z-30">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('map');
          }}
          className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <span>ماهور</span>
        </a>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-emerald-700 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تغییر تم روشن و تیره"
            title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('map');
              setMapMode('draw');
            }}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>مزرعه جدید</span>
          </button>
        </div>
      </header>

      {/* Mobile Nav Strip */}
      <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Workspace Container */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto">
        {/* Right Sidebar: Farmer Account & My Farms Selector */}
        <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          {/* Farmer Profile & Date */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {formatJalaliLong(todayIso())}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="خروج از حساب کاربری"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Farm List */}
          <div className="p-4 flex-1 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                فهرست مزارع من ({toPersianDigits(farms.length)})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('map');
                  setMapMode('draw');
                }}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                + ترسیم قطعه
              </button>
            </div>

            {loadingFarms ? (
              <div className="space-y-2">
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : farms.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center space-y-2.5">
                <Pentagon className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  هنوز مزرعه‌ای در حساب ابری خود ثبت نکرده‌اید. روی نقشه پلیگون بکشید یا یک مزرعه نمونه بارگذاری کنید.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('map');
                      setMapMode('draw');
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    ترسیم مزرعه روی نقشه
                  </button>
                  <button
                    type="button"
                    onClick={handleSeedSample}
                    disabled={seedingSample}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    {seedingSample ? 'در حال ایجاد...' : 'افزودن مزرعه نمونه قزوین'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {farms.map((f) => {
                  const selected = f.id === selectedFarmId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFarmId(f.id)}
                      className={`w-full text-right p-3 rounded-lg border transition-colors ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {f.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex items-center gap-1.5">
                        <span>{f.cropType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{toPersianDigits(f.areaHectares)} هکتار</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Farm Quick Telemetry Footer */}
          {selectedFarm && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white truncate">
                خلاصه وضعیت قطعه فعال
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                <span>تاریخ کاشت:</span>
                <span>{formatJalaliShort(selectedFarm.plantingDate)}</span>
              </div>
              {weather && (
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>پنجره سمپاشی:</span>
                  <span
                    className={`font-semibold ${
                      weather.advisories.sprayingStatus === 'optimal'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : weather.advisories.sprayingStatus === 'caution'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {weather.advisories.sprayingStatus === 'optimal'
                      ? 'مناسب'
                      : weather.advisories.sprayingStatus === 'caution'
                        ? 'احتیاط'
                        : 'نامناسب'}
                  </span>
                </div>
              )}
              {ndviData && (
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>شاخص سبزینگی (NDVI):</span>
                  <span className="flex items-center gap-1.5 font-mono-tabular font-bold text-slate-900 dark:text-white">
                    <span
                      className="w-2 h-2 rounded-sm"
                      style={{ backgroundColor: ndviToColor(ndviData.currentMeanNdvi) }}
                    />
                    {ndviData.currentMeanNdvi.toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Export / Backup Links */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              دریافت نسخه پشتیبان پروژه
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href="/api/export/source-zip"
                download="mahour-agri-source.zip"
                className="px-2.5 py-2 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>سورس ZIP</span>
              </a>
              <a
                href="/api/export/standalone-html"
                download="mahour-agri-standalone.html"
                className="px-2.5 py-2 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>فایل HTML</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 min-w-0 flex flex-col gap-5">
          {activeTab === 'map' && (
            <>
              <div className="h-[540px] lg:h-[600px] w-full">
                <SatelliteMap
                  farms={farms}
                  selectedFarm={selectedFarm}
                  onSelectFarm={(id) => setSelectedFarmId(id)}
                  mapMode={mapMode}
                  onChangeMapMode={setMapMode}
                  onPolygonDrawn={(pts) => setPendingPolygon(pts)}
                  onPolygonEdited={handleUpdatePolygon}
                  ndviData={ndviData}
                  showNdviOverlay={showNdviOverlay}
                  onToggleNdviOverlay={() => setShowNdviOverlay((v) => !v)}
                  onSelectNdviDate={(iso) => {
                    if (selectedFarm) computeNdvi(selectedFarm, operations, iso);
                  }}
                />
              </div>

              {/* Quick Glance Strip Below Map */}
              {selectedFarm && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('weather')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      دما و رطوبت خاک مزرعه
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {weather
                        ? `${toPersianDigits(weather.current.temperature)}°C · خاک ${toPersianDigits(weather.current.soilMoisture1_3)}٪`
                        : 'در حال دریافت...'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('weather')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      پنجره سمپاشی و باد
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {weather
                        ? `${
                            weather.advisories.sprayingStatus === 'optimal'
                              ? 'مناسب'
                              : weather.advisories.sprayingStatus === 'caution'
                                ? 'احتیاط'
                                : 'نامناسب'
                          } · ${toPersianDigits(weather.current.windSpeed)} km/h`
                        : 'در حال ارزیابی...'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('myfarm')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      عملیات ثبت‌شده در مزرعه من
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {toPersianDigits(operations.length)} عملیات زراعی
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ndvi')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      سبزینگی ماهواره‌ای (NDVI)
                    </div>
                    <div className="text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-1">
                      {ndviData ? ndviData.currentMeanNdvi.toFixed(3) : '—'}
                    </div>
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'myfarm' && (
            <MyFarmPanel
              farm={selectedFarm}
              operations={operations}
              loadingOps={loadingOps}
              onAddOperation={handleAddOperation}
              onDeleteOperation={handleDeleteOperation}
              onUpdatePlantingDate={handleUpdatePlantingDate}
              onEditPolygon={() => {
                setActiveTab('map');
                setMapMode('edit');
              }}
              onDeleteFarm={handleDeleteFarm}
              onOpenNdviTab={() => setActiveTab('ndvi')}
              onStartDrawFarm={() => {
                setActiveTab('map');
                setMapMode('draw');
              }}
            />
          )}

          {activeTab === 'weather' && (
            <AgroWeatherPanel
              farm={selectedFarm}
              weather={weather}
              loading={loadingWeather}
              error={weatherError}
              onRefresh={() => selectedFarm && loadWeather(selectedFarm)}
            />
          )}

          {activeTab === 'ndvi' && (
            <NdviMonitorPanel
              farm={selectedFarm}
              operations={operations}
              ndviData={ndviData}
              loading={loadingNdvi}
              onSelectPassDate={(iso) =>
                selectedFarm && computeNdvi(selectedFarm, operations, iso)
              }
              onShowOnMap={() => {
                setShowNdviOverlay(true);
                setMapMode('view');
                setActiveTab('map');
              }}
            />
          )}
        </main>
      </div>

      {/* Modal for New Drawn Polygon Metadata */}
      {pendingPolygon && (
        <FarmFormModal
          polygon={pendingPolygon}
          onCancel={() => setPendingPolygon(null)}
          onSubmit={handleCreateFarm}
        />
      )}
    </div>
  );
}
