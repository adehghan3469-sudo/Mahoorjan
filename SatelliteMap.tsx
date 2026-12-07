import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Search,
  Crosshair,
  Pentagon,
  Undo2,
  Check,
  X,
  Layers,
  Satellite,
  Map as MapIcon,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { Farm, LatLngPoint, NdviAnalysisResult } from '../types';
import {
  calculateCentroid,
  calculatePolygonAreaHectares,
  calculatePolygonAreaSqMeters,
  calculatePolygonPerimeterMeters,
  ndviToColor,
  ndviToLabel,
} from '../utils/geo';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';

interface SatelliteMapProps {
  farms: Farm[];
  selectedFarm: Farm | null;
  onSelectFarm: (farmId: string) => void;
  mapMode: 'view' | 'draw' | 'edit';
  onChangeMapMode: (mode: 'view' | 'draw' | 'edit') => void;
  onPolygonDrawn: (polygon: LatLngPoint[]) => void;
  onPolygonEdited: (farmId: string, polygon: LatLngPoint[]) => void;
  ndviData: NdviAnalysisResult | null;
  showNdviOverlay: boolean;
  onToggleNdviOverlay: () => void;
  onSelectNdviDate: (isoDate: string) => void;
}

interface SearchResultItem {
  name: string;
  lat: number;
  lng: number;
}

export const SatelliteMap: React.FC<SatelliteMapProps> = ({
  farms,
  selectedFarm,
  onSelectFarm,
  mapMode,
  onChangeMapMode,
  onPolygonDrawn,
  onPolygonEdited,
  ndviData,
  showNdviOverlay,
  onToggleNdviOverlay,
  onSelectNdviDate,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const farmsGroupRef = useRef<L.LayerGroup | null>(null);
  const drawGroupRef = useRef<L.LayerGroup | null>(null);
  const ndviGroupRef = useRef<L.LayerGroup | null>(null);

  const [baseLayer, setBaseLayer] = useState<'satellite' | 'street'>('satellite');
  const [showPlaceLabels, setShowPlaceLabels] = useState(true);
  const [draftPoints, setDraftPoints] = useState<LatLngPoint[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  // Sync draft points when entering edit mode
  useEffect(() => {
    if (mapMode === 'edit' && selectedFarm) {
      setDraftPoints(selectedFarm.polygon);
    } else if (mapMode === 'draw') {
      setDraftPoints([]);
    } else {
      setDraftPoints([]);
    }
  }, [mapMode, selectedFarm?.id]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = selectedFarm
      ? [selectedFarm.centroid.lat, selectedFarm.centroid.lng]
      : [35.6892, 51.389];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: selectedFarm ? 15 : 6,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    const sat = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Esri World Imagery',
        maxZoom: 19,
      }
    ).addTo(map);

    const labels = L.tileLayer(
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        opacity: 0.85,
      }
    ).addTo(map);

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: 'OpenStreetMap',
      maxZoom: 19,
    });

    satelliteLayerRef.current = sat;
    labelsLayerRef.current = labels;
    osmLayerRef.current = osm;

    farmsGroupRef.current = L.layerGroup().addTo(map);
    ndviGroupRef.current = L.layerGroup().addTo(map);
    drawGroupRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch basemap / labels
  useEffect(() => {
    const map = mapRef.current;
    const sat = satelliteLayerRef.current;
    const labels = labelsLayerRef.current;
    const osm = osmLayerRef.current;
    if (!map || !sat || !labels || !osm) return;

    if (baseLayer === 'satellite') {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
      if (showPlaceLabels) {
        if (!map.hasLayer(labels)) labels.addTo(map);
      } else if (map.hasLayer(labels)) {
        map.removeLayer(labels);
      }
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (map.hasLayer(labels)) map.removeLayer(labels);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [baseLayer, showPlaceLabels]);

  // Handle map clicks during draw / edit mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (mapMode === 'draw' || mapMode === 'edit') {
        setDraftPoints((prev) => [
          ...prev,
          { lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) },
        ]);
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [mapMode]);

  // Cursor style during draw/edit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (mapMode === 'draw' || mapMode === 'edit') {
      el.style.cursor = 'crosshair';
    } else {
      el.style.cursor = '';
    }
  }, [mapMode]);

  // Fly to selected farm when selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedFarm || mapMode === 'draw') return;
    if (selectedFarm.polygon.length >= 3) {
      const bounds = L.latLngBounds(selectedFarm.polygon.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 17, animate: true });
    }
  }, [selectedFarm?.id]);

  // Render saved farm polygons
  useEffect(() => {
    const group = farmsGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const farm of farms) {
      if (mapMode === 'edit' && selectedFarm?.id === farm.id) continue;
      const isSelected = selectedFarm?.id === farm.id;
      const coords = farm.polygon.map((p) => [p.lat, p.lng] as [number, number]);

      const polygon = L.polygon(coords, {
        color: isSelected ? '#22c55e' : '#eab308',
        weight: isSelected ? 3 : 2,
        opacity: 0.95,
        fillColor: isSelected ? '#16a34a' : '#eab308',
        fillOpacity: isSelected && showNdviOverlay ? 0.05 : isSelected ? 0.2 : 0.12,
      });

      polygon.bindTooltip(
        `<div style="font-family:Vazirmatn,sans-serif;direction:rtl;text-align:right">
          <strong>${farm.name}</strong><br/>
          <span>${farm.cropType} · ${toPersianDigits(farm.areaHectares)} هکتار</span>
        </div>`,
        { sticky: true }
      );

      polygon.on('click', () => {
        if (mapMode === 'view') {
          onSelectFarm(farm.id);
        }
      });

      polygon.addTo(group);
    }
  }, [farms, selectedFarm?.id, mapMode, showNdviOverlay, onSelectFarm]);

  // Render NDVI raster cells inside selected farm polygon
  useEffect(() => {
    const group = ndviGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!showNdviOverlay || !ndviData || !selectedFarm || mapMode !== 'view') return;

    for (const cell of ndviData.gridCells) {
      const halfLat = cell.latStep / 2;
      const halfLng = cell.lngStep / 2;
      const bounds: L.LatLngBoundsExpression = [
        [cell.lat - halfLat, cell.lng - halfLng],
        [cell.lat + halfLat, cell.lng + halfLng],
      ];
      const color = ndviToColor(cell.ndvi);
      const rect = L.rectangle(bounds, {
        stroke: false,
        fillColor: color,
        fillOpacity: 0.72,
      });

      rect.bindPopup(
        `<div style="font-size:12px;line-height:1.7">
          <div><strong>شاخص سبزینگی NDVI:</strong> <span dir="ltr" style="font-family:monospace">${cell.ndvi.toFixed(2)}</span></div>
          <div>وضعیت: ${ndviToLabel(cell.ndvi)}</div>
          <div>تاریخ گذر ماهواره: ${formatJalaliShort(ndviData.selectedDate)}</div>
        </div>`
      );
      rect.addTo(group);
    }
  }, [showNdviOverlay, ndviData, selectedFarm?.id, mapMode]);

  // Render interactive draft polygon & draggable vertex handles
  useEffect(() => {
    const group = drawGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mapMode === 'view' || draftPoints.length === 0) return;

    const latLngs = draftPoints.map((p) => [p.lat, p.lng] as [number, number]);

    if (draftPoints.length >= 3) {
      L.polygon(latLngs, {
        color: '#38bdf8',
        weight: 2.5,
        dashArray: '6 4',
        fillColor: '#0ea5e9',
        fillOpacity: 0.24,
      }).addTo(group);
    } else if (draftPoints.length === 2) {
      L.polyline(latLngs, {
        color: '#38bdf8',
        weight: 2.5,
        dashArray: '6 4',
      }).addTo(group);
    }

    draftPoints.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'mahour-vertex-handle',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:#ffffff;border:3px solid ${
          idx === 0 ? '#16a34a' : '#0284c7'
        };box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker([pt.lat, pt.lng], {
        icon,
        draggable: true,
      });

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setDraftPoints((prev) =>
          prev.map((item, i) =>
            i === idx
              ? { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) }
              : item
          )
        );
      });

      marker.addTo(group);
    });
  }, [draftPoints, mapMode]);

  const liveAreaHa = useMemo(() => calculatePolygonAreaHectares(draftPoints), [draftPoints]);
  const liveAreaSqM = useMemo(
    () => Math.round(calculatePolygonAreaSqMeters(draftPoints)),
    [draftPoints]
  );
  const livePerimeterM = useMemo(() => calculatePolygonPerimeterMeters(draftPoints), [draftPoints]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = (await res.json()) as { results?: SearchResultItem[] };
      setSearchResults(data.results || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoStatus('مرورگر شما از موقعیت‌یاب GPS پشتیبانی نمی‌کند.');
      return;
    }
    setGeoStatus('در حال دریافت موقعیت GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        mapRef.current?.flyTo([pos.coords.latitude, pos.coords.longitude], 16, {
          animate: true,
        });
      },
      () => {
        setGeoStatus('دسترسی به موقعیت مکانی تأیید نشد.');
        setTimeout(() => setGeoStatus(null), 3500);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleFinishDrawing = () => {
    if (draftPoints.length < 3) return;
    if (mapMode === 'draw') {
      onPolygonDrawn(draftPoints);
    } else if (mapMode === 'edit' && selectedFarm) {
      onPolygonEdited(selectedFarm.id, draftPoints);
      onChangeMapMode('view');
    }
  };

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
      <div ref={containerRef} className="w-full h-full min-h-[480px] z-0" />

      {/* Top Overlay: Search + Map Layer Switcher */}
      <div className="absolute top-3 right-3 left-3 z-[400] flex flex-wrap items-start justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی شهر، روستا یا منطقه مزرعه..."
              className="w-64 sm:w-72 pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              aria-label="جستجو"
              className="absolute left-2 p-1 text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400"
            >
              <Search className="w-4 h-4" />
            </button>

            {searchResults.length > 0 && (
              <div className="absolute top-full mt-1 right-0 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-56 overflow-y-auto z-50">
                {searchResults.map((item, idx) => (
                  <button
                    key={`${item.lat}_${item.lng}_${idx}`}
                    type="button"
                    onClick={() => {
                      mapRef.current?.flyTo([item.lat, item.lng], 15, { animate: true });
                      setSearchResults([]);
                    }}
                    className="w-full text-right px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                  >
                    {item.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSearchResults([])}
                  className="w-full py-1.5 text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  بستن نتایج
                </button>
              </div>
            )}
          </form>

          <button
            type="button"
            onClick={handleLocateMe}
            title="رفتن به موقعیت GPS فعلی"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Crosshair className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>موقعیت من</span>
          </button>

          {searching && (
            <span className="px-2.5 py-1.5 text-xs rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300">
              در حال جستجو...
            </span>
          )}
          {geoStatus && (
            <span className="px-2.5 py-1.5 text-xs rounded-lg bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              {geoStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          {selectedFarm && mapMode === 'view' && (
            <button
              type="button"
              onClick={onToggleNdviOverlay}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                showNdviOverlay
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {showNdviOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>لایه سبزینگی NDVI</span>
            </button>
          )}

          <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-sm">
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                baseLayer === 'satellite'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              <span>ماهواره‌ای</span>
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('street')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                baseLayer === 'street'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>معابر</span>
            </button>
          </div>

          {baseLayer === 'satellite' && (
            <button
              type="button"
              onClick={() => setShowPlaceLabels((v) => !v)}
              title="نمایش نام شهرها و مرزها"
              className={`p-2 rounded-lg border shadow-sm transition-colors ${
                showPlaceLabels
                  ? 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400'
                  : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-400'
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Drawing HUD */}
      {(mapMode === 'draw' || mapMode === 'edit') && (
        <div className="absolute bottom-4 right-4 left-14 z-[400] pointer-events-auto">
          <div className="max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Pentagon className="w-4 h-4 text-sky-600" />
                <span>
                  {mapMode === 'draw'
                    ? 'حالت ترسیم مزرعه جدید: روی گوشه‌های زمین در نقشه کلیک کنید'
                    : 'حالت ویرایش مرز مزرعه: نقاط را بکشید یا نقطه جدید اضافه کنید'}
                </span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums flex flex-wrap items-center gap-2">
                <span>نقاط ثبت‌شده: {toPersianDigits(draftPoints.length)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  مساحت: <strong className="text-emerald-700 dark:text-emerald-400">{toPersianDigits(liveAreaHa)}</strong> هکتار ({toPersianDigits(liveAreaSqM.toLocaleString())} مترمربع)
                </span>
                <span aria-hidden="true">·</span>
                <span>محیط: {toPersianDigits(livePerimeterM)} متر</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                disabled={draftPoints.length === 0}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>حذف آخرین نقطه</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraftPoints([]);
                  onChangeMapMode('view');
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>انصراف</span>
              </button>

              <button
                type="button"
                onClick={handleFinishDrawing}
                disabled={draftPoints.length < 3}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{mapMode === 'draw' ? 'ثبت و ادامه مشخصات' : 'ذخیره مرز جدید'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom NDVI Overlay Legend & Date Scrubber */}
      {mapMode === 'view' && showNdviOverlay && ndviData && selectedFarm && (
        <div className="absolute bottom-4 right-4 left-14 z-[400] pointer-events-auto">
          <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <span>پایش ماهواره‌ای سبزینگی ({formatJalaliShort(ndviData.selectedDate)})</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  NDVI میانگین: {ndviData.currentMeanNdvi.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>تنش (۰.۱)</span>
                <div
                  className="w-28 h-2.5 rounded-sm"
                  style={{
                    background:
                      'linear-gradient(to left, #15803d, #22c55e, #84cc16, #eab308, #ea580c, #b91c1c)',
                  }}
                />
                <span>تراکم بالا (۰.۹)</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                خط زمانی ماهواره:
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, ndviData.timeline.length - 1)}
                value={Math.max(
                  0,
                  ndviData.timeline.findIndex((t) => t.date === ndviData.selectedDate)
                )}
                onChange={(e) => {
                  const pt = ndviData.timeline[Number(e.target.value)];
                  if (pt) onSelectNdviDate(pt.date);
                }}
                className="flex-1 accent-emerald-700 cursor-pointer"
              />
              <span className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 shrink-0">
                {formatJalaliShort(ndviData.selectedDate)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Quick Draw CTA when in View Mode */}
      {mapMode === 'view' && !showNdviOverlay && (
        <div className="absolute bottom-4 right-4 z-[400] pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMapMode('draw')}
            className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 shadow-lg flex items-center gap-2 whitespace-nowrap"
          >
            <Pentagon className="w-4 h-4" />
            <span>ترسیم پلیگون مزرعه جدید</span>
          </button>
          {selectedFarm && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 shadow-sm tabular-nums">
              <span className="font-semibold">{selectedFarm.name}</span>
              <span aria-hidden="true">·</span>
              <span>{toPersianDigits(selectedFarm.areaHectares)} هکتار</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                {selectedFarm.centroid.lat.toFixed(4)}, {selectedFarm.centroid.lng.toFixed(4)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
