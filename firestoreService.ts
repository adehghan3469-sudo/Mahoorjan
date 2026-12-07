import type { User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Farm,
  FarmOperation,
  LatLngPoint,
  OperationCategory,
  UserProfile,
} from '../types';
import { daysAgoIso } from '../utils/jalali';

// Volumetric bounds synchronized verbatim with firebase-blueprint.json & firestore.rules
const LIMITS = {
  NAME_MAX: 120,
  USER_NAME_MAX: 100,
  EMAIL_MAX: 160,
  ROLE_MAX: 80,
  REGION_MAX: 120,
  CROP_MAX: 80,
  CULTIVAR_MAX: 80,
  IRRIGATION_MAX: 80,
  TITLE_MAX: 140,
  MATERIAL_MAX: 140,
  DOSAGE_MAX: 80,
  NOTES_MAX: 600,
  POLYGON_MAX: 200,
};

function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  const s = String(val ?? fallback).trim();
  return s.slice(0, max);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const path = `users/${fbUser.uid}`;
  try {
    const ref = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: fbUser.uid,
        name: String(data.name || fbUser.displayName || 'کشاورز ماهور'),
        identifier: String(data.email || fbUser.email || ''),
        officeRole: String(data.officeRole || 'کشاورز / بهره‌بردار'),
        createdAt: toIsoString(data.createdAt),
      };
    }

    const name = clampStr(fbUser.displayName || fbUser.email?.split('@')[0], LIMITS.USER_NAME_MAX, 'کشاورز ماهور');
    const email = clampStr(fbUser.email, LIMITS.EMAIL_MAX, 'user@mahour.ir');
    const officeRole = clampStr('کشاورز / بهره‌بردار', LIMITS.ROLE_MAX);

    await setDoc(ref, {
      uid: fbUser.uid,
      name,
      email,
      officeRole,
      createdAt: serverTimestamp(),
    });

    return {
      id: fbUser.uid,
      name,
      identifier: email,
      officeRole,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserFarms(uid: string): Promise<Farm[]> {
  const path = 'farms';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const list: Farm[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        name: String(data.name),
        region: String(data.region || ''),
        cropType: String(data.cropType),
        cultivar: String(data.cultivar || ''),
        irrigationType: String(data.irrigationType || ''),
        plantingDate: String(data.plantingDate),
        polygon: Array.isArray(data.polygon) ? (data.polygon as LatLngPoint[]) : [],
        centroid: (data.centroid as LatLngPoint) || { lat: 36.2246, lng: 49.9475 },
        areaHectares: Number(data.areaHectares) || 1,
        perimeterMeters: Number(data.perimeterMeters) || 100,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFarmInFirestore(
  uid: string,
  payload: {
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
  }
): Promise<Farm> {
  const path = 'farms';
  try {
    const sanitizedPoly = payload.polygon.slice(0, LIMITS.POLYGON_MAX).map((p) => ({
      lat: Number(p.lat.toFixed(6)),
      lng: Number(p.lng.toFixed(6)),
    }));
    const sanitizedCentroid = {
      lat: Number(payload.centroid.lat.toFixed(6)),
      lng: Number(payload.centroid.lng.toFixed(6)),
    };
    const plantingDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.plantingDate)
      ? payload.plantingDate
      : daysAgoIso(30);

    const farmDocData = {
      ownerId: uid,
      name: clampStr(payload.name, LIMITS.NAME_MAX, 'مزرعه جدید'),
      region: clampStr(payload.region, LIMITS.REGION_MAX, 'ایران'),
      cropType: clampStr(payload.cropType, LIMITS.CROP_MAX, 'گندم'),
      cultivar: clampStr(payload.cultivar, LIMITS.CULTIVAR_MAX, 'اصلاح‌شده'),
      irrigationType: clampStr(payload.irrigationType, LIMITS.IRRIGATION_MAX, 'آبیاری تحت فشار'),
      plantingDate,
      polygon: sanitizedPoly,
      centroid: sanitizedCentroid,
      areaHectares: Math.max(0.01, Number(payload.areaHectares) || 1),
      perimeterMeters: Math.max(1, Number(payload.perimeterMeters) || 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, path), farmDocData);

    // Log initial planting operation
    const opPath = `farms/${docRef.id}/operations`;
    await addDoc(collection(db, opPath), {
      farmId: docRef.id,
      ownerId: uid,
      type: 'planting',
      title: clampStr(`کاشت ${farmDocData.cropType} (${farmDocData.cultivar})`, LIMITS.TITLE_MAX),
      materialName: clampStr(`بذر / نهال ${farmDocData.cropType}`, LIMITS.MATERIAL_MAX),
      dosage: clampStr('طبق دستورالعمل کاشت', LIMITS.DOSAGE_MAX),
      performedAt: plantingDate,
      notes: clampStr('ثبت خودکار تاریخ کاشت همزمان با ترسیم پلیگون مزرعه.', LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
    });

    const nowIso = new Date().toISOString();
    return {
      id: docRef.id,
      ownerId: uid,
      name: farmDocData.name,
      region: farmDocData.region,
      cropType: farmDocData.cropType,
      cultivar: farmDocData.cultivar,
      irrigationType: farmDocData.irrigationType,
      plantingDate,
      polygon: sanitizedPoly,
      centroid: sanitizedCentroid,
      areaHectares: farmDocData.areaHectares,
      perimeterMeters: farmDocData.perimeterMeters,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFarmPolygonInFirestore(
  farmId: string,
  polygon: LatLngPoint[],
  centroid: LatLngPoint,
  areaHectares: number,
  perimeterMeters: number
): Promise<void> {
  const path = `farms/${farmId}`;
  try {
    const sanitizedPoly = polygon.slice(0, LIMITS.POLYGON_MAX).map((p) => ({
      lat: Number(p.lat.toFixed(6)),
      lng: Number(p.lng.toFixed(6)),
    }));
    await updateDoc(doc(db, 'farms', farmId), {
      polygon: sanitizedPoly,
      centroid: {
        lat: Number(centroid.lat.toFixed(6)),
        lng: Number(centroid.lng.toFixed(6)),
      },
      areaHectares: Math.max(0.01, Number(areaHectares) || 1),
      perimeterMeters: Math.max(1, Number(perimeterMeters) || 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFarmPlantingDateInFirestore(
  farmId: string,
  plantingDate: string
): Promise<void> {
  const path = `farms/${farmId}`;
  try {
    await updateDoc(doc(db, 'farms', farmId), {
      plantingDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFarmInFirestore(farmId: string, uid: string): Promise<void> {
  const path = `farms/${farmId}`;
  try {
    // Delete operations subcollection first (respecting rules)
    const opsSnap = await getDocs(
      query(collection(db, `farms/${farmId}/operations`), where('ownerId', '==', uid), limit(100))
    );
    await Promise.all(opsSnap.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(doc(db, 'farms', farmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadFarmOperations(farmId: string, uid: string): Promise<FarmOperation[]> {
  const path = `farms/${farmId}/operations`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const list: FarmOperation[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        farmId: String(data.farmId),
        ownerId: String(data.ownerId),
        type: data.type as OperationCategory,
        title: String(data.title),
        materialName: String(data.materialName || '—'),
        dosage: String(data.dosage || '—'),
        performedAt: String(data.performedAt),
        notes: String(data.notes || ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFarmOperationInFirestore(
  farmId: string,
  uid: string,
  op: {
    type: OperationCategory;
    title: string;
    materialName: string;
    dosage: string;
    performedAt: string;
    notes: string;
  }
): Promise<FarmOperation> {
  const path = `farms/${farmId}/operations`;
  try {
    const performedAt = /^\d{4}-\d{2}-\d{2}$/.test(op.performedAt)
      ? op.performedAt
      : daysAgoIso(0);
    const payload = {
      farmId,
      ownerId: uid,
      type: op.type,
      title: clampStr(op.title, LIMITS.TITLE_MAX, 'عملیات مزرعه'),
      materialName: clampStr(op.materialName, LIMITS.MATERIAL_MAX, '—'),
      dosage: clampStr(op.dosage, LIMITS.DOSAGE_MAX, '—'),
      performedAt,
      notes: clampStr(op.notes, LIMITS.NOTES_MAX, ''),
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);

    if (op.type === 'planting') {
      await updateFarmPlantingDateInFirestore(farmId, performedAt);
    }

    return {
      id: docRef.id,
      farmId,
      ownerId: uid,
      type: payload.type,
      title: payload.title,
      materialName: payload.materialName,
      dosage: payload.dosage,
      performedAt: payload.performedAt,
      notes: payload.notes,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFarmOperationInFirestore(
  farmId: string,
  opId: string
): Promise<void> {
  const path = `farms/${farmId}/operations/${opId}`;
  try {
    await deleteDoc(doc(db, 'farms', farmId, 'operations', opId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit user-triggered sample farm seeding (<= 5 docs, never run automatically on mount).
 */
export async function seedSampleFarmForUser(uid: string): Promise<Farm> {
  const path = 'farms';
  try {
    const qazvinPoly: LatLngPoint[] = [
      { lat: 36.2268, lng: 49.9445 },
      { lat: 36.2268, lng: 49.9502 },
      { lat: 36.2226, lng: 49.9505 },
      { lat: 36.2224, lng: 49.9448 },
    ];
    const plantingDate = daysAgoIso(54);
    const farmDocRef = await addDoc(collection(db, path), {
      ownerId: uid,
      name: 'مزرعه نمونه گندم آبی دشت قزوین - پلاک ۱۲',
      region: 'دشت قزوین، آبیک',
      cropType: 'گندم آبی',
      cultivar: 'میهن (پاییزه)',
      irrigationType: 'آبیاری بارانی / تیپ',
      plantingDate,
      polygon: qazvinPoly,
      centroid: { lat: 36.22465, lng: 49.9475 },
      areaHectares: 23.48,
      perimeterMeters: 1940,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const opsRef = collection(db, `farms/${farmDocRef.id}/operations`);
    const sampleOps: Array<{
      type: OperationCategory;
      title: string;
      materialName: string;
      dosage: string;
      performedAt: string;
      notes: string;
    }> = [
      {
        type: 'planting',
        title: 'کاشت پاییزه گندم رقم میهن',
        materialName: 'بذر گواهی‌شده میهن (ضدعفونی شده)',
        dosage: '۲۱۰ کیلوگرم در هکتار',
        performedAt: plantingDate,
        notes: 'بستر خاک با عمق ۴ سانتی‌متر و رطوبت گاورو آماده شد.',
      },
      {
        type: 'fertilizing',
        title: 'کوددهی استارتر و ازت پایه',
        materialName: 'فسفات آمونیوم + اوره گرانوله',
        dosage: '۱۲۰ کیلوگرم در هکتار',
        performedAt: daysAgoIso(36),
        notes: 'توصیه دفتر فنی ماهور بر اساس آزمون خاک.',
      },
      {
        type: 'spraying',
        title: 'سمپاشی علف‌کش مزرعه',
        materialName: 'آتلانتیس + توفوردی',
        dosage: '۱.۲ لیتر در هکتار',
        performedAt: daysAgoIso(24),
        notes: 'اجرا در پنجره آرام صبحگاهی با باد زیر ۸ کیلومتر بر ساعت.',
      },
      {
        type: 'biostimulant',
        title: 'محلول‌پاشی تقویتی ضدتنش و رشد رویشی',
        materialName: 'آمینواسید + عصاره جلبک دریایی + روی کلاته',
        dosage: '۲.۵ لیتر در هکتار',
        performedAt: daysAgoIso(14),
        notes: 'برای رفع شوک علف‌کش و افزایش پنجه‌زنی تجویز شد.',
      },
    ];

    await Promise.all(
      sampleOps.map((op) =>
        addDoc(opsRef, {
          farmId: farmDocRef.id,
          ownerId: uid,
          ...op,
          createdAt: serverTimestamp(),
        })
      )
    );

    const nowIso = new Date().toISOString();
    return {
      id: farmDocRef.id,
      ownerId: uid,
      name: 'مزرعه نمونه گندم آبی دشت قزوین - پلاک ۱۲',
      region: 'دشت قزوین، آبیک',
      cropType: 'گندم آبی',
      cultivar: 'میهن (پاییزه)',
      irrigationType: 'آبیاری بارانی / تیپ',
      plantingDate,
      polygon: qazvinPoly,
      centroid: { lat: 36.22465, lng: 49.9475 },
      areaHectares: 23.48,
      perimeterMeters: 1940,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
