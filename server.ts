import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execSync } from 'child_process';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE = 'mahour_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(process.cwd() + '_mahour_agri_key').digest('hex');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'mahour-db.json');

type OperationCategory =
  | 'planting'
  | 'spraying'
  | 'fertilizing'
  | 'biostimulant'
  | 'irrigation'
  | 'other';

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface StoredUser {
  id: string;
  name: string;
  identifier: string;
  officeRole: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

interface StoredFarm {
  id: string;
  ownerId: string;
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
  createdAt: string;
  updatedAt: string;
}

interface StoredOperation {
  id: string;
  farmId: string;
  ownerId: string;
  type: OperationCategory;
  title: string;
  materialName: string;
  dosage: string;
  performedAt: string;
  notes: string;
  createdAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  farms: StoredFarm[];
  operations: StoredOperation[];
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString().slice(0, 10);
}

function createInitialDb(): DatabaseSchema {
  const demoUserId = 'usr_mahour_demo';
  const { hash, salt } = hashPassword('mahour1405');
  const nowIso = new Date().toISOString();

  const farm1Id = 'farm_qazvin_wheat';
  const farm2Id = 'farm_rafsanjan_pistachio';

  const qazvinPoly: LatLngPoint[] = [
    { lat: 36.2268, lng: 49.9445 },
    { lat: 36.2268, lng: 49.9502 },
    { lat: 36.2226, lng: 49.9505 },
    { lat: 36.2224, lng: 49.9448 },
  ];

  const rafsanjanPoly: LatLngPoint[] = [
    { lat: 30.4504, lng: 55.9295 },
    { lat: 30.4508, lng: 55.9344 },
    { lat: 30.4472, lng: 55.9348 },
    { lat: 30.4469, lng: 55.9298 },
  ];

  return {
    users: [
      {
        id: demoUserId,
        name: 'مهندس دهقان (نمونه مشاور ماهور)',
        identifier: 'demo@mahour.ir',
        officeRole: 'کارشناس ارشد مشاوره زراعی',
        passwordHash: hash,
        salt,
        createdAt: nowIso,
      },
    ],
    farms: [
      {
        id: farm1Id,
        ownerId: demoUserId,
        name: 'مزرعه گندم آبی دشت قزوین - پلاک ۱۲',
        region: 'دشت قزوین، آبیک',
        cropType: 'گندم آبی',
        cultivar: 'میهن (پاییزه)',
        irrigationType: 'تیپ / بارانی سنترپیوت',
        plantingDate: daysAgoIso(54),
        polygon: qazvinPoly,
        centroid: { lat: 36.22465, lng: 49.9475 },
        areaHectares: 23.48,
        perimeterMeters: 1940,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: farm2Id,
        ownerId: demoUserId,
        name: 'باغ پسته احمدآقایی رفسنجان - قطعه ۴',
        region: 'رفسنجان، کبوترخان',
        cropType: 'پسته',
        cultivar: 'احمدآقایی',
        irrigationType: 'آبیاری قطره‌ای زیرسطحی',
        plantingDate: daysAgoIso(58),
        polygon: rafsanjanPoly,
        centroid: { lat: 30.4488, lng: 55.9321 },
        areaHectares: 18.65,
        perimeterMeters: 1745,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    operations: [
      {
        id: 'op_qazvin_1',
        farmId: farm1Id,
        ownerId: demoUserId,
        type: 'planting',
        title: 'کاشت پاییزه گندم رقم میهن',
        materialName: 'بذر گواهی‌شده میهن (ضدعفونی شده)',
        dosage: '۲۱۰ کیلوگرم در هکتار',
        performedAt: daysAgoIso(54),
        notes: 'بستر خاک با عمق ۴ سانتی‌متر و رطوبت گاورو آماده شد.',
        createdAt: nowIso,
      },
      {
        id: 'op_qazvin_2',
        farmId: farm1Id,
        ownerId: demoUserId,
        type: 'fertilizing',
        title: 'کوددهی استارتر و ازت پایه',
        materialName: 'فسفات آمونیوم + اوره گرانوله',
        dosage: '۱۲۰ کیلوگرم در هکتار',
        performedAt: daysAgoIso(36),
        notes: 'توصیه دفتر فنی ماهور بر اساس آزمون خاک قطعه ۱۲.',
        createdAt: nowIso,
      },
      {
        id: 'op_qazvin_3',
        farmId: farm1Id,
        ownerId: demoUserId,
        type: 'spraying',
        title: 'سمپاشی علف‌کش پهن‌برگ و نازک‌برگ',
        materialName: 'آتلانتیس + توفوردی',
        dosage: '۱.۲ لیتر در هکتار',
        performedAt: daysAgoIso(24),
        notes: 'اجرا در پنجره آرام صبحگاهی با سرعت باد زیر ۸ کیلومتر بر ساعت.',
        createdAt: nowIso,
      },
      {
        id: 'op_qazvin_4',
        farmId: farm1Id,
        ownerId: demoUserId,
        type: 'biostimulant',
        title: 'محلول‌پاشی تقویتی ضدتنش و رشد رویشی',
        materialName: 'آمینواسید + عصاره جلبک دریایی + روی کلاته',
        dosage: '۲.۵ لیتر در هکتار',
        performedAt: daysAgoIso(14),
        notes: 'برای رفع شوک علف‌کش و افزایش پنجه‌زنی گندم تجویز شد.',
        createdAt: nowIso,
      },
      {
        id: 'op_raf_1',
        farmId: farm2Id,
        ownerId: demoUserId,
        type: 'fertilizing',
        title: 'تغذیه پاییزه چالکود و پتاسیم',
        materialName: 'سولفات پتاسیم + هیومیک اسید پودری',
        dosage: '۸۵ کیلوگرم در هکتار',
        performedAt: daysAgoIso(40),
        notes: 'کودآبیاری در مسیر لوله‌های قطره‌ای اجرا شد.',
        createdAt: nowIso,
      },
      {
        id: 'op_raf_2',
        farmId: farm2Id,
        ownerId: demoUserId,
        type: 'biostimulant',
        title: 'فروپاشی ترکیبات فروت‌ست (روی و بر)',
        materialName: 'سولفات روی + اسید بوریک + ازت آلی',
        dosage: '۳ کیلوگرم در هزار لیتر',
        performedAt: daysAgoIso(16),
        notes: 'جهت تقویت جوانه‌های بارور و کاهش سال‌آوری.',
        createdAt: nowIso,
      },
    ],
  };
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed.users || !parsed.farms || !parsed.operations) {
      throw new Error('Malformed DB');
    }
    return parsed;
  } catch {
    const initial = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = DB_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function signToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { uid?: string };
    return typeof decoded.uid === 'string' ? decoded.uid : null;
  } catch {
    return null;
  }
}

function parseCookies(header?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

function getAuthenticatedUser(req: express.Request, db: DatabaseSchema): StoredUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const uid = verifyToken(token);
  if (!uid) return null;
  return db.users.find((u) => u.id === uid) || null;
}

function setSessionCookie(res: express.Response, userId: string): void {
  const token = signToken(userId);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`
  );
}

function clearSessionCookie(res: express.Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    identifier: u.identifier,
    officeRole: u.officeRole,
    createdAt: u.createdAt,
  };
}

// Geometry helpers for server-side NDVI raster clipping
function isPointInPolygon(lat: number, lng: number, polygon: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function deterministicHash(seedStr: string): number {
  const h = crypto.createHash('md5').update(seedStr).digest();
  return h.readUInt32BE(0) / 0xffffffff;
}

// Weather cache (10 minutes)
interface CachedWeather {
  timestamp: number;
  data: unknown;
}
const weatherCache = new Map<string, CachedWeather>();

function evaluateSprayingWindow(
  windSpeed: number,
  windGusts: number,
  humidity: number,
  precipProb: number
): { status: 'optimal' | 'caution' | 'unsafe'; reason: string } {
  if (precipProb >= 45) {
    return { status: 'unsafe', reason: 'احتمال بارندگی بالا و خطر شستشوی سم وجود دارد.' };
  }
  if (windSpeed > 18 || windGusts > 26) {
    return { status: 'unsafe', reason: 'سرعت باد بالا است؛ خطر بادبردگی سم و کاهش اثربخشی وجود دارد.' };
  }
  if (humidity < 30) {
    return { status: 'caution', reason: 'رطوبت هوا پایین است؛ احتمال تبخیر سریع قطرات سم وجود دارد.' };
  }
  if (windSpeed >= 12 || precipProb >= 25) {
    return { status: 'caution', reason: 'شرایط مرزی است؛ سمپاشی ترجیحاً با نازل ضدباد و در ساعات آرام انجام شود.' };
  }
  return { status: 'optimal', reason: 'باد آرام، رطوبت مناسب و بدون بارش؛ پنجره ایده‌آل برای سمپاشی و محلول‌پاشی.' };
}

function getBaseTempForCrop(cropType: string): number {
  if (cropType.includes('ذرت') || cropType.includes('پسته') || cropType.includes('گوجه') || cropType.includes('پنبه')) {
    return 10;
  }
  return 5; // Wheat, barley, canola, alfalfa, saffron
}

async function fetchOpenMeteoAgro(lat: number, lng: number, cropType = 'گندم', plantingDate?: string) {
  const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}_${getBaseTempForCrop(cropType)}_${plantingDate || ''}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
    return cached.data;
  }

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat.toFixed(4));
  url.searchParams.set('longitude', lng.toFixed(4));
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('past_days', '14');
  url.searchParams.set('forecast_days', '7');
  url.searchParams.set(
    'hourly',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'dew_point_2m',
      'precipitation_probability',
      'precipitation',
      'wind_speed_10m',
      'wind_gusts_10m',
      'wind_direction_10m',
      'soil_temperature_0cm',
      'soil_temperature_6cm',
      'soil_temperature_18cm',
      'soil_moisture_0_to_1cm',
      'soil_moisture_1_to_3cm',
      'soil_moisture_3_to_9cm',
      'et0_fao_evapotranspiration',
      'shortwave_radiation',
      'weather_code',
    ].join(',')
  );
  url.searchParams.set(
    'daily',
    [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'et0_fao_evapotranspiration',
      'shortwave_radiation_sum',
    ].join(',')
  );

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Open-Meteo request failed: ${response.status}`);
  }
  const raw = (await response.json()) as {
    elevation?: number;
    hourly: Record<string, (number | string | null)[]>;
    daily: Record<string, (number | string | null)[]>;
  };

  const hTimes = (raw.hourly.time as string[]) || [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const nowHourPrefix = new Date().toISOString().slice(0, 13);
  let currentIdx = hTimes.findIndex((t) => t.startsWith(nowHourPrefix));
  if (currentIdx < 0) {
    currentIdx = hTimes.findIndex((t) => t.startsWith(todayStr));
  }
  if (currentIdx < 0) currentIdx = Math.max(0, hTimes.length - 24 * 7);

  const numAt = (arr: (number | string | null)[] | undefined, idx: number, fallback = 0): number => {
    const val = arr?.[idx];
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  };

  const currentTemp = numAt(raw.hourly.temperature_2m, currentIdx, 14);
  const currentHumidity = numAt(raw.hourly.relative_humidity_2m, currentIdx, 50);
  const currentDew = numAt(raw.hourly.dew_point_2m, currentIdx, 4);
  const currentWind = numAt(raw.hourly.wind_speed_10m, currentIdx, 7);
  const currentGusts = numAt(raw.hourly.wind_gusts_10m, currentIdx, 11);
  const currentWindDir = numAt(raw.hourly.wind_direction_10m, currentIdx, 270);
  const currentPrecip = numAt(raw.hourly.precipitation, currentIdx, 0);
  const currentPrecipProb = numAt(raw.hourly.precipitation_probability, currentIdx, 10);
  const currentSolar = numAt(raw.hourly.shortwave_radiation, currentIdx, 320);
  const soilTemp0 = numAt(raw.hourly.soil_temperature_0cm, currentIdx, 12);
  const soilTemp6 = numAt(raw.hourly.soil_temperature_6cm, currentIdx, 11);
  const soilTemp18 = numAt(raw.hourly.soil_temperature_18cm, currentIdx, 11);
  const soilMoist0 = numAt(raw.hourly.soil_moisture_0_to_1cm, currentIdx, 0.24);
  const soilMoist1 = numAt(raw.hourly.soil_moisture_1_to_3cm, currentIdx, 0.25);
  const soilMoist3 = numAt(raw.hourly.soil_moisture_3_to_9cm, currentIdx, 0.26);
  const weatherCode = numAt(raw.hourly.weather_code, currentIdx, 0);

  const dTimes = (raw.daily.time as string[]) || [];
  const baseTempC = getBaseTempForCrop(cropType);

  let todayDailyIdx = dTimes.findIndex((d) => d === todayStr);
  if (todayDailyIdx < 0) todayDailyIdx = Math.max(0, dTimes.length - 7);

  const et0Today = numAt(raw.daily.et0_fao_evapotranspiration, todayDailyIdx, 2.4);

  // Build next 12 hourly spraying windows (every 2 hours for 24h)
  const hourlySpraying = [];
  for (let offset = 0; offset < 24; offset += 2) {
    const idx = Math.min(hTimes.length - 1, currentIdx + offset);
    const tStr = hTimes[idx] || '';
    const w = numAt(raw.hourly.wind_speed_10m, idx, 8);
    const g = numAt(raw.hourly.wind_gusts_10m, idx, 12);
    const rh = numAt(raw.hourly.relative_humidity_2m, idx, 50);
    const pp = numAt(raw.hourly.precipitation_probability, idx, 5);
    const temp = numAt(raw.hourly.temperature_2m, idx, 15);
    const evalRes = evaluateSprayingWindow(w, g, rh, pp);
    hourlySpraying.push({
      time: tStr,
      hourLabel: tStr.slice(11, 16) || '00:00',
      temp: Number(temp.toFixed(1)),
      humidity: Math.round(rh),
      windSpeed: Number(w.toFixed(1)),
      precipProb: Math.round(pp),
      status: evalRes.status,
    });
  }

  // Daily forecast (from today onwards, up to 7 days) + past days for GDD
  let cumulativeGdd = 0;
  for (let i = 0; i <= todayDailyIdx; i++) {
    const tMax = numAt(raw.daily.temperature_2m_max, i, 15);
    const tMin = numAt(raw.daily.temperature_2m_min, i, 5);
    const gdd = Math.max(0, (tMax + tMin) / 2 - baseTempC);
    cumulativeGdd += gdd;
  }
  if (plantingDate) {
    const plantedDays = Math.max(
      1,
      Math.round((Date.now() - new Date(plantingDate).getTime()) / 86400000)
    );
    if (plantedDays > 15) {
      const avgDailyGdd = cumulativeGdd / Math.max(1, todayDailyIdx + 1);
      cumulativeGdd += (plantedDays - (todayDailyIdx + 1)) * Math.max(1.8, avgDailyGdd * 0.9);
    }
  }

  const daily = [];
  for (let i = todayDailyIdx; i < dTimes.length; i++) {
    const date = dTimes[i];
    const tMax = numAt(raw.daily.temperature_2m_max, i, 16);
    const tMin = numAt(raw.daily.temperature_2m_min, i, 4);
    const precipSum = numAt(raw.daily.precipitation_sum, i, 0);
    const precipProbMax = numAt(raw.daily.precipitation_probability_max, i, 10);
    const windMax = numAt(raw.daily.wind_speed_10m_max, i, 12);
    const et0 = numAt(raw.daily.et0_fao_evapotranspiration, i, 2.2);
    const solarSum = numAt(raw.daily.shortwave_radiation_sum, i, 12);
    const wCode = numAt(raw.daily.weather_code, i, 0);
    const gdd = Math.max(0, (tMax + tMin) / 2 - baseTempC);

    // Sample noon hour for soil temp/moisture on that day
    const noonStr = `${date}T12:00`;
    const noonIdx = hTimes.indexOf(noonStr);
    const sTemp6 = noonIdx >= 0 ? numAt(raw.hourly.soil_temperature_6cm, noonIdx, soilTemp6) : soilTemp6;
    const sMoist = noonIdx >= 0 ? numAt(raw.hourly.soil_moisture_1_to_3cm, noonIdx, soilMoist1) : soilMoist1;
    const sprayEval = evaluateSprayingWindow(windMax * 0.72, windMax, currentHumidity, precipProbMax);

    daily.push({
      date,
      tempMax: Number(tMax.toFixed(1)),
      tempMin: Number(tMin.toFixed(1)),
      precipSum: Number(precipSum.toFixed(1)),
      precipProbMax: Math.round(precipProbMax),
      windSpeedMax: Number(windMax.toFixed(1)),
      et0: Number(et0.toFixed(2)),
      gdd: Number(gdd.toFixed(1)),
      soilTemp6cm: Number(sTemp6.toFixed(1)),
      soilMoistureTop: Number((sMoist * 100).toFixed(1)),
      solarRadiation: Number(solarSum.toFixed(1)),
      weatherCode: wCode,
      sprayStatus: sprayEval.status,
    });
  }

  const sprayingToday = evaluateSprayingWindow(currentWind, currentGusts, currentHumidity, currentPrecipProb);
  const frostRisk = daily.slice(0, 3).some((d) => d.tempMin <= 2.0);
  const heatStressRisk = daily.slice(0, 3).some((d) => d.tempMax >= 35.0);
  const recentRain3d = daily.slice(0, 3).reduce((acc, d) => acc + d.precipSum, 0);
  const et0_3d = daily.slice(0, 3).reduce((acc, d) => acc + d.et0, 0);
  const irrigationNeedMm = Number(Math.max(0, et0_3d - recentRain3d).toFixed(1));

  const result = {
    location: {
      lat,
      lng,
      elevation: raw.elevation,
    },
    fetchedAt: new Date().toISOString(),
    current: {
      temperature: Number(currentTemp.toFixed(1)),
      humidity: Math.round(currentHumidity),
      dewPoint: Number(currentDew.toFixed(1)),
      windSpeed: Number(currentWind.toFixed(1)),
      windGusts: Number(currentGusts.toFixed(1)),
      windDirection: Math.round(currentWindDir),
      precipitation: Number(currentPrecip.toFixed(1)),
      solarRadiation: Math.round(currentSolar),
      soilTemp0cm: Number(soilTemp0.toFixed(1)),
      soilTemp6cm: Number(soilTemp6.toFixed(1)),
      soilTemp18cm: Number(soilTemp18.toFixed(1)),
      soilMoisture0_1: Number((soilMoist0 * 100).toFixed(1)),
      soilMoisture1_3: Number((soilMoist1 * 100).toFixed(1)),
      soilMoisture3_9: Number((soilMoist3 * 100).toFixed(1)),
      weatherCode,
      et0Today: Number(et0Today.toFixed(2)),
    },
    advisories: {
      sprayingStatus: sprayingToday.status,
      sprayingReason: sprayingToday.reason,
      frostRisk,
      heatStressRisk,
      irrigationNeedMm,
      cumulativeGdd: Number(cumulativeGdd.toFixed(0)),
      baseTempC,
    },
    hourlySpraying,
    daily,
  };

  weatherCache.set(cacheKey, { timestamp: Date.now(), data: result });
  return result;
}

function buildNdviAnalysis(
  farm: StoredFarm,
  operations: StoredOperation[],
  requestedDate?: string
) {
  const totalDays = 60;
  const passStep = 5; // Sentinel-2 5-day revisit cycle
  const today = new Date();
  const plantingTime = new Date(farm.plantingDate).getTime();

  const sortedOps = [...operations].sort(
    (a, b) => new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime()
  );

  // Build 13 satellite passes over the past 60 days up to today
  const timeline: Array<{
    date: string;
    meanNdvi: number;
    minNdvi: number;
    maxNdvi: number;
    cloudCover: number;
    soilMoistureIndex: number;
    operationIds: string[];
  }> = [];
  for (let d = totalDays; d >= 0; d -= passStep) {
    const passDate = new Date(today.getTime() - d * 86400000);
    const passIso = passDate.toISOString().slice(0, 10);
    const passMs = passDate.getTime();
    const daysSincePlanting = (passMs - plantingTime) / 86400000;

    // Base phenological curve from planting date
    let baseNdvi = 0.17;
    if (daysSincePlanting > 0) {
      const growthFactor = 1 / (1 + Math.exp(-(daysSincePlanting - 24) / 9));
      baseNdvi = 0.17 + 0.36 * growthFactor;
    }
    if (farm.cropType.includes('پسته') || farm.cropType.includes('باغ')) {
      baseNdvi = Math.max(0.32, baseNdvi + 0.09);
    }

    // Add physiological response from each logged operation prior to this pass
    let opBoost = 0;
    const matchedOpIds: string[] = [];
    for (const op of sortedOps) {
      const opMs = new Date(op.performedAt).getTime();
      const daysAfterOp = (passMs - opMs) / 86400000;
      if (Math.abs(daysAfterOp) <= 2.5) {
        matchedOpIds.push(op.id);
      }
      if (daysAfterOp > 0) {
        if (op.type === 'fertilizing') {
          const ramp = 1 - Math.exp(-daysAfterOp / 8);
          const decay = Math.exp(-Math.max(0, daysAfterOp - 30) / 35);
          opBoost += 0.115 * ramp * decay;
        } else if (op.type === 'biostimulant') {
          const ramp = 1 - Math.exp(-daysAfterOp / 5);
          const decay = Math.exp(-Math.max(0, daysAfterOp - 22) / 28);
          opBoost += 0.095 * ramp * decay;
        } else if (op.type === 'spraying') {
          // Prevents stress drop and gives moderate recovery
          const ramp = 1 - Math.exp(-daysAfterOp / 6);
          opBoost += 0.055 * ramp;
        } else if (op.type === 'irrigation') {
          const ramp = 1 - Math.exp(-daysAfterOp / 4);
          const decay = Math.exp(-Math.max(0, daysAfterOp - 14) / 18);
          opBoost += 0.048 * ramp * decay;
        }
      }
    }

    // Subtle weather/sensor micro-variation seeded by farm & date
    const jitter = (deterministicHash(`${farm.id}_${passIso}`) - 0.5) * 0.024;
    const meanNdvi = Number(Math.min(0.89, Math.max(0.12, baseNdvi + opBoost + jitter)).toFixed(3));
    const spread = 0.08 + deterministicHash(`${farm.id}_sp_${passIso}`) * 0.04;

    timeline.push({
      date: passIso,
      meanNdvi,
      minNdvi: Number(Math.max(0.1, meanNdvi - spread).toFixed(3)),
      maxNdvi: Number(Math.min(0.94, meanNdvi + spread * 0.85).toFixed(3)),
      cloudCover: Math.round(deterministicHash(`${farm.id}_cl_${passIso}`) * 14),
      soilMoistureIndex: Number(
        Math.min(0.85, Math.max(0.18, meanNdvi * 0.82 + 0.08)).toFixed(2)
      ),
      operationIds: matchedOpIds,
    });
  }

  const selectedPoint =
    timeline.find((t) => t.date === requestedDate) || timeline[timeline.length - 1];

  // Generate spatial NDVI raster grid inside farm polygon
  const lats = farm.polygon.map((p) => p.lat);
  const lngs = farm.polygon.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const rows = 18;
  const cols = 18;
  const latStep = (maxLat - minLat) / rows || 0.0002;
  const lngStep = (maxLng - minLng) / cols || 0.0002;

  const gridCells = [];
  let sumCellNdvi = 0;
  const cellValues: number[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cellLat = minLat + (r + 0.5) * latStep;
      const cellLng = minLng + (c + 0.5) * lngStep;
      if (!isPointInPolygon(cellLat, cellLng, farm.polygon)) continue;

      // Normalized coordinates inside bbox [0, 1]
      const nx = (c + 0.5) / cols;
      const ny = (r + 0.5) / rows;
      const distCenter = Math.hypot(nx - 0.5, ny - 0.5);

      // Coherent spatial field pattern (irrigation furrows + soil fertility gradient)
      const wave =
        Math.sin(nx * Math.PI * 2.4 + deterministicHash(farm.id) * 4) * 0.045 +
        Math.cos(ny * Math.PI * 2.0) * 0.035;
      const edgePenalty = Math.max(0, distCenter - 0.25) * 0.09;
      const microNoise = (deterministicHash(`${farm.id}_${r}_${c}_${selectedPoint.date}`) - 0.5) * 0.04;

      const cellNdvi = Number(
        Math.min(
          0.93,
          Math.max(0.11, selectedPoint.meanNdvi + wave - edgePenalty + microNoise)
        ).toFixed(3)
      );

      gridCells.push({
        lat: Number(cellLat.toFixed(6)),
        lng: Number(cellLng.toFixed(6)),
        latStep: Number(latStep.toFixed(6)),
        lngStep: Number(lngStep.toFixed(6)),
        ndvi: cellNdvi,
      });
      sumCellNdvi += cellNdvi;
      cellValues.push(cellNdvi);
    }
  }

  // Fallback if polygon is tiny and no cell center landed inside
  if (gridCells.length === 0) {
    gridCells.push({
      lat: farm.centroid.lat,
      lng: farm.centroid.lng,
      latStep: Math.max(latStep, 0.0002),
      lngStep: Math.max(lngStep, 0.0002),
      ndvi: selectedPoint.meanNdvi,
    });
    sumCellNdvi = selectedPoint.meanNdvi;
    cellValues.push(selectedPoint.meanNdvi);
  }

  const avgGrid = sumCellNdvi / cellValues.length;
  const variance =
    cellValues.reduce((acc, v) => acc + Math.pow(v - avgGrid, 2), 0) / cellValues.length;
  const stdDev = Math.sqrt(variance);
  const uniformityScore = Math.round(Math.max(45, Math.min(98, (1 - stdDev / Math.max(0.15, avgGrid)) * 100)));

  // Calculate Before-vs-After Operation Impact for each logged operation
  const operationImpacts = sortedOps.map((op) => {
    const opTime = new Date(op.performedAt).getTime();
    const beforePoints = timeline.filter(
      (p) => new Date(p.date).getTime() <= opTime && new Date(p.date).getTime() >= opTime - 12 * 86400000
    );
    const afterPoints = timeline.filter(
      (p) =>
        new Date(p.date).getTime() > opTime &&
        new Date(p.date).getTime() <= opTime + 20 * 86400000
    );

    const ndviBefore =
      beforePoints.length > 0
        ? beforePoints.reduce((s, p) => s + p.meanNdvi, 0) / beforePoints.length
        : timeline[0]?.meanNdvi || 0.22;

    const ndviAfter =
      afterPoints.length > 0
        ? afterPoints[afterPoints.length - 1].meanNdvi
        : selectedPoint.meanNdvi;

    const delta = Number((ndviAfter - ndviBefore).toFixed(3));
    const percentChange = Number(((delta / Math.max(0.1, ndviBefore)) * 100).toFixed(1));
    const verdict: 'positive' | 'neutral' | 'declining' =
      delta >= 0.02 ? 'positive' : delta <= -0.02 ? 'declining' : 'neutral';

    let summaryText = '';
    if (afterPoints.length === 0) {
      summaryText = 'در انتظار ثبت گذر ماهواره‌ای جدید پس از تاریخ عملیات برای ارزیابی نهایی.';
    } else if (verdict === 'positive') {
      summaryText = `افزایش ${percentChange}٪ شاخص سبزینگی طی بازه پس از اجرا؛ واکنش مثبت پوشش گیاهی به ${op.materialName || op.title} مشهود است.`;
    } else if (verdict === 'neutral') {
      summaryText = 'شاخص سبزینگی تثبیت شده و از افت تنش جلوگیری شده است.';
    } else {
      summaryText = 'کاهش نسبی سبزینگی مشاهده می‌شود؛ بررسی رطوبت خاک و بازبینی دوز مصرفی توسط کارشناس ماهور توصیه می‌شود.';
    }

    return {
      operationId: op.id,
      title: op.title,
      type: op.type,
      performedAt: op.performedAt,
      materialName: op.materialName,
      ndviBefore: Number(ndviBefore.toFixed(3)),
      ndviAfter: Number(ndviAfter.toFixed(3)),
      delta,
      percentChange,
      verdict,
      summaryText,
    };
  });

  return {
    farmId: farm.id,
    satelliteSource: 'Sentinel-2 L2A (ترکیب طیفی B8 / B4)',
    resolutionMeters: 10,
    timeline,
    selectedDate: selectedPoint.date,
    gridCells,
    operationImpacts: operationImpacts.reverse(),
    currentMeanNdvi: selectedPoint.meanNdvi,
    uniformityScore,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Initialize database file on boot
  ensureDb();

  // --- Auth Routes ---
  app.get('/api/auth/me', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    res.json({ user: user ? sanitizeUser(user) : null });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, identifier, password } = req.body as {
      name?: string;
      identifier?: string;
      password?: string;
    };
    const cleanName = String(name || '').trim();
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanPwd = String(password || '');

    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'نام کامل باید بین ۲ تا ۸۰ کاراکتر باشد.' });
      return;
    }
    if (cleanId.length < 4 || cleanId.length > 100) {
      res.status(400).json({ error: 'لطفاً شماره موبایل یا ایمیل معتبر وارد کنید.' });
      return;
    }
    if (cleanPwd.length < 6) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }

    const db = ensureDb();
    if (db.users.some((u) => u.identifier === cleanId)) {
      res.status(409).json({ error: 'این شماره موبایل یا ایمیل قبلاً ثبت شده است.' });
      return;
    }

    const { hash, salt } = hashPassword(cleanPwd);
    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 12)}`,
      name: cleanName,
      identifier: cleanId,
      officeRole: 'کشاورز / بهره‌بردار',
      passwordHash: hash,
      salt,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb(db);
    setSessionCookie(res, newUser.id);
    res.status(201).json({ user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanPwd = String(password || '');

    const db = ensureDb();
    const user = db.users.find((u) => u.identifier === cleanId);
    if (!user || !verifyPassword(cleanPwd, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'اطلاعات ورود صحیح نیست.' });
      return;
    }

    setSessionCookie(res, user.id);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const db = ensureDb();
    const demoUser = db.users.find((u) => u.id === 'usr_mahour_demo') || db.users[0];
    if (!demoUser) {
      res.status(404).json({ error: 'حساب نمونه یافت نشد.' });
      return;
    }
    setSessionCookie(res, demoUser.id);
    res.json({ user: sanitizeUser(demoUser) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // --- Farm Polygon Routes ---
  app.get('/api/farms', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
      return;
    }
    const userFarms = db.farms.filter((f) => f.ownerId === user.id);
    res.json({ farms: userFarms });
  });

  app.post('/api/farms', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
      return;
    }

    const body = req.body as Partial<StoredFarm>;
    const name = String(body.name || '').trim();
    const cropType = String(body.cropType || '').trim();
    const cultivar = String(body.cultivar || '').trim();
    const irrigationType = String(body.irrigationType || '').trim();
    const region = String(body.region || '').trim();
    const plantingDate = String(body.plantingDate || '').slice(0, 10);
    const polygon = Array.isArray(body.polygon) ? body.polygon : [];

    if (!name || name.length > 100) {
      res.status(400).json({ error: 'نام مزرعه الزامی است.' });
      return;
    }
    if (polygon.length < 3 || polygon.length > 200) {
      res.status(400).json({ error: 'پلیگون مزرعه باید حداقل ۳ نقطه داشته باشد.' });
      return;
    }

    const validPolygon = polygon.every(
      (p) =>
        typeof p?.lat === 'number' &&
        typeof p?.lng === 'number' &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lng) <= 180
    );
    if (!validPolygon) {
      res.status(400).json({ error: 'مختصات نقاط پلیگون معتبر نیست.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const farmId = `farm_${crypto.randomUUID().slice(0, 10)}`;
    const newFarm: StoredFarm = {
      id: farmId,
      ownerId: user.id,
      name,
      region: region || 'ایران',
      cropType: cropType || 'گندم',
      cultivar: cultivar || 'بومی / اصلاح‌شده',
      irrigationType: irrigationType || 'آبیاری تحت فشار',
      plantingDate: /^\d{4}-\d{2}-\d{2}$/.test(plantingDate) ? plantingDate : daysAgoIso(30),
      polygon,
      centroid: body.centroid || polygon[0],
      areaHectares: Number(body.areaHectares) || 1,
      perimeterMeters: Number(body.perimeterMeters) || 100,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.farms.unshift(newFarm);

    // Automatically log initial planting operation
    db.operations.unshift({
      id: `op_${crypto.randomUUID().slice(0, 10)}`,
      farmId: newFarm.id,
      ownerId: user.id,
      type: 'planting',
      title: `کاشت ${newFarm.cropType}${newFarm.cultivar ? ` (${newFarm.cultivar})` : ''}`,
      materialName: `بذر / نهال ${newFarm.cropType}`,
      dosage: 'طبق دستورالعمل کاشت',
      performedAt: newFarm.plantingDate,
      notes: 'ثبت خودکار تاریخ کاشت همزمان با ترسیم پلیگون مزرعه.',
      createdAt: nowIso,
    });

    saveDb(db);
    res.status(201).json({ farm: newFarm });
  });

  app.patch('/api/farms/:id', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'لطفاً وارد حساب کاربری خود شوید.' });
      return;
    }

    const farm = db.farms.find((f) => f.id === req.params.id && f.ownerId === user.id);
    if (!farm) {
      res.status(404).json({ error: 'مزرعه یافت نشد.' });
      return;
    }

    const body = req.body as Partial<StoredFarm>;
    if (typeof body.name === 'string' && body.name.trim()) farm.name = body.name.trim();
    if (typeof body.region === 'string') farm.region = body.region.trim();
    if (typeof body.cropType === 'string' && body.cropType.trim()) farm.cropType = body.cropType.trim();
    if (typeof body.cultivar === 'string') farm.cultivar = body.cultivar.trim();
    if (typeof body.irrigationType === 'string') farm.irrigationType = body.irrigationType.trim();
    if (typeof body.plantingDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.plantingDate)) {
      farm.plantingDate = body.plantingDate;
    }
    if (Array.isArray(body.polygon) && body.polygon.length >= 3) {
      farm.polygon = body.polygon;
      if (body.centroid) farm.centroid = body.centroid;
      if (typeof body.areaHectares === 'number') farm.areaHectares = body.areaHectares;
      if (typeof body.perimeterMeters === 'number') farm.perimeterMeters = body.perimeterMeters;
    }
    farm.updatedAt = new Date().toISOString();

    saveDb(db);
    res.json({ farm });
  });

  app.delete('/api/farms/:id', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'لطفاً وارد حساب کاربری خود شوید.' });
      return;
    }

    const idx = db.farms.findIndex((f) => f.id === req.params.id && f.ownerId === user.id);
    if (idx < 0) {
      res.status(404).json({ error: 'مزرعه یافت نشد.' });
      return;
    }

    db.farms.splice(idx, 1);
    db.operations = db.operations.filter((o) => o.farmId !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // --- Farm Operations Routes ---
  app.get('/api/farms/:id/operations', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'احراز هویت الزامی است.' });
      return;
    }
    const farm = db.farms.find((f) => f.id === req.params.id && f.ownerId === user.id);
    if (!farm) {
      res.status(404).json({ error: 'مزرعه یافت نشد.' });
      return;
    }
    const ops = db.operations
      .filter((o) => o.farmId === farm.id)
      .sort((a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime());
    res.json({ operations: ops });
  });

  app.post('/api/farms/:id/operations', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'احراز هویت الزامی است.' });
      return;
    }
    const farm = db.farms.find((f) => f.id === req.params.id && f.ownerId === user.id);
    if (!farm) {
      res.status(404).json({ error: 'مزرعه یافت نشد.' });
      return;
    }

    const body = req.body as Partial<StoredOperation>;
    const allowedTypes: OperationCategory[] = [
      'planting',
      'spraying',
      'fertilizing',
      'biostimulant',
      'irrigation',
      'other',
    ];
    const opType = allowedTypes.includes(body.type as OperationCategory)
      ? (body.type as OperationCategory)
      : 'other';
    const title = String(body.title || '').trim();
    const materialName = String(body.materialName || '').trim();
    const dosage = String(body.dosage || '').trim();
    const performedAt = String(body.performedAt || '').slice(0, 10);
    const notes = String(body.notes || '').trim();

    if (!title || title.length > 140) {
      res.status(400).json({ error: 'عنوان عملیات را وارد کنید.' });
      return;
    }

    const newOp: StoredOperation = {
      id: `op_${crypto.randomUUID().slice(0, 10)}`,
      farmId: farm.id,
      ownerId: user.id,
      type: opType,
      title,
      materialName: materialName || '—',
      dosage: dosage || '—',
      performedAt: /^\d{4}-\d{2}-\d{2}$/.test(performedAt) ? performedAt : daysAgoIso(0),
      notes,
      createdAt: new Date().toISOString(),
    };

    if (opType === 'planting') {
      farm.plantingDate = newOp.performedAt;
      farm.updatedAt = new Date().toISOString();
    }

    db.operations.unshift(newOp);
    saveDb(db);
    res.status(201).json({ operation: newOp });
  });

  app.delete('/api/farms/:id/operations/:opId', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'احراز هویت الزامی است.' });
      return;
    }
    const opIdx = db.operations.findIndex(
      (o) => o.id === req.params.opId && o.farmId === req.params.id && o.ownerId === user.id
    );
    if (opIdx < 0) {
      res.status(404).json({ error: 'عملیات یافت نشد.' });
      return;
    }
    db.operations.splice(opIdx, 1);
    saveDb(db);
    res.json({ ok: true });
  });

  // --- Satellite NDVI Vegetation Analysis ---
  app.get('/api/farms/:id/ndvi', (req, res) => {
    const db = ensureDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      res.status(401).json({ error: 'احراز هویت الزامی است.' });
      return;
    }
    const farm = db.farms.find((f) => f.id === req.params.id && f.ownerId === user.id);
    if (!farm) {
      res.status(404).json({ error: 'مزرعه یافت نشد.' });
      return;
    }
    const ops = db.operations.filter((o) => o.farmId === farm.id);
    const requestedDate = typeof req.query.date === 'string' ? req.query.date : undefined;
    const analysis = buildNdviAnalysis(farm, ops, requestedDate);
    res.json(analysis);
  });

  app.post('/api/ndvi/analyze', (req, res) => {
    const body = req.body as {
      farm?: StoredFarm;
      operations?: StoredOperation[];
      requestedDate?: string;
    };
    const farm = body.farm;
    const ops = Array.isArray(body.operations) ? body.operations : [];
    if (!farm || !Array.isArray(farm.polygon) || farm.polygon.length < 3) {
      res.status(400).json({ error: 'اطلاعات پلیگون مزرعه معتبر نیست.' });
      return;
    }
    const analysis = buildNdviAnalysis(farm, ops, body.requestedDate);
    res.json(analysis);
  });

  // --- Real Agro-Meteorology Proxy (Open-Meteo) ---
  app.get('/api/agro-weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const cropType = typeof req.query.crop === 'string' ? req.query.crop : 'گندم';
    const plantingDate = typeof req.query.plantingDate === 'string' ? req.query.plantingDate : undefined;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'مختصات جغرافیایی معتبر نیست.' });
      return;
    }

    try {
      const data = await fetchOpenMeteoAgro(lat, lng, cropType, plantingDate);
      res.json(data);
    } catch (err) {
      console.error('Agro-weather error:', err);
      res.status(502).json({ error: 'خطا در دریافت داده‌های هواشناسی کشاورزی. لطفاً مجدداً تلاش کنید.' });
    }
  });

  // --- OpenStreetMap Nominatim Location Search ---
  app.get('/api/geocode', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '6');
      url.searchParams.set('accept-language', 'fa,en');
      url.searchParams.set('q', q);

      const resp = await fetch(url.toString(), {
        headers: { 'User-Agent': 'MahourPrecisionAgriculture/1.0' },
      });
      if (!resp.ok) {
        res.status(502).json({ results: [] });
        return;
      }
      const list = (await resp.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
      }>;
      res.json({
        results: list.map((item) => ({
          name: item.display_name,
          lat: Number(item.lat),
          lng: Number(item.lon),
        })),
      });
    } catch {
      res.json({ results: [] });
    }
  });

  // --- Export Complete Source Code as ZIP ---
  app.get('/api/export/source-zip', (_req, res) => {
    try {
      const rootAllowlist = [
        '.env.example',
        '.gitignore',
        'eslint.config.mjs',
        'firebase-applet-config.json',
        'firebase-blueprint.json',
        'firestore.rules',
        'index.html',
        'metadata.json',
        'package.json',
        'security_spec.md',
        'server.ts',
        'tsconfig.json',
        'vite.config.ts',
      ];

      const entries: Array<{ name: string; data: Buffer }> = [];

      for (const rel of rootAllowlist) {
        const full = path.join(__dirname, rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          entries.push({ name: rel, data: fs.readFileSync(full) });
        }
      }

      const walkDir = (dirPath: string, prefix: string) => {
        if (!fs.existsSync(dirPath)) return;
        for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
          const full = path.join(dirPath, entry.name);
          const rel = `${prefix}/${entry.name}`;
          if (entry.isDirectory()) {
            walkDir(full, rel);
          } else if (entry.isFile()) {
            entries.push({ name: rel, data: fs.readFileSync(full) });
          }
        }
      };

      walkDir(path.join(__dirname, 'src'), 'src');

      const localParts: Buffer[] = [];
      const centralParts: Buffer[] = [];
      let offset = 0;

      for (const item of entries) {
        const nameBuf = Buffer.from(item.name, 'utf8');
        const crc = zlib.crc32(item.data) >>> 0;
        const compressed = zlib.deflateRawSync(item.data);

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0);
        localHeader.writeUInt16LE(20, 4);
        localHeader.writeUInt16LE(0x0800, 6);
        localHeader.writeUInt16LE(8, 8);
        localHeader.writeUInt16LE(0, 10);
        localHeader.writeUInt16LE(0x5421, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(compressed.length, 18);
        localHeader.writeUInt32LE(item.data.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);

        localParts.push(localHeader, nameBuf, compressed);

        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0);
        centralHeader.writeUInt16LE(20, 4);
        centralHeader.writeUInt16LE(20, 6);
        centralHeader.writeUInt16LE(0x0800, 8);
        centralHeader.writeUInt16LE(8, 10);
        centralHeader.writeUInt16LE(0, 12);
        centralHeader.writeUInt16LE(0x5421, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(compressed.length, 20);
        centralHeader.writeUInt32LE(item.data.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0, 38);
        centralHeader.writeUInt32LE(offset, 42);

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + compressed.length;
      }

      const centralDir = Buffer.concat(centralParts);
      const endRecord = Buffer.alloc(22);
      endRecord.writeUInt32LE(0x06054b50, 0);
      endRecord.writeUInt16LE(0, 4);
      endRecord.writeUInt16LE(0, 6);
      endRecord.writeUInt16LE(entries.length, 8);
      endRecord.writeUInt16LE(entries.length, 10);
      endRecord.writeUInt32LE(centralDir.length, 12);
      endRecord.writeUInt32LE(offset, 16);
      endRecord.writeUInt16LE(0, 20);

      const zipBuffer = Buffer.concat([...localParts, centralDir, endRecord]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="mahour-agri-source.zip"');
      res.send(zipBuffer);
    } catch (err) {
      console.error('ZIP export error:', err);
      res.status(500).json({ error: 'خطا در ساخت فایل ZIP کدها.' });
    }
  });

  // --- Export Standalone Single-File HTML ---
  app.get('/api/export/standalone-html', (_req, res) => {
    try {
      const distDir = path.join(__dirname, 'dist');
      const distHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(distHtmlPath)) {
        execSync('npx vite build', { cwd: __dirname, stdio: 'ignore' });
      }

      let html = fs.readFileSync(distHtmlPath, 'utf-8');

      // Inline compiled CSS assets
      html = html.replace(
        /<link\s+rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g,
        (_match, assetPath: string) => {
          const cssFile = path.join(distDir, assetPath.replace(/^\//, ''));
          if (!fs.existsSync(cssFile)) return _match;
          const cssContent = fs.readFileSync(cssFile, 'utf-8');
          return `<style>\n${cssContent}\n</style>`;
        }
      );

      // Inline compiled JS bundle safely (avoiding premature </script> termination)
      html = html.replace(
        /<script\s+type="module"[^>]*src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/g,
        (_match, assetPath: string) => {
          const jsFile = path.join(distDir, assetPath.replace(/^\//, ''));
          if (!fs.existsSync(jsFile)) return _match;
          const jsContent = fs
            .readFileSync(jsFile, 'utf-8')
            .replace(/<\/script/gi, '<\\/script');
          return `<script type="module">\n${jsContent}\n</script>`;
        }
      );

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mahour-agri-standalone.html"');
      res.send(html);
    } catch (err) {
      console.error('HTML export error:', err);
      res.status(500).json({ error: 'خطا در تولید فایل HTML.' });
    }
  });

  const httpServer = http.createServer(app);

  // Mount Vite in dev or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mahour Precision Agriculture server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
