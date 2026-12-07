import type { LatLngPoint } from '../types';

const EARTH_RADIUS_M = 6378137;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates geodesic polygon area on WGS84 sphere in square meters.
 */
export function calculatePolygonAreaSqMeters(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;
  let area = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    area +=
      toRad(p2.lng - p1.lng) *
      (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  area = (area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2;
  return Math.abs(area);
}

export function calculatePolygonAreaHectares(points: LatLngPoint[]): number {
  return Number((calculatePolygonAreaSqMeters(points) / 10000).toFixed(2));
}

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function calculatePolygonPerimeterMeters(points: LatLngPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    if (points.length === 2 && i === 1) break;
    total += haversineDistanceMeters(p1, p2);
  }
  return Math.round(total);
}

export function calculateCentroid(points: LatLngPoint[]): LatLngPoint {
  if (points.length === 0) return { lat: 35.6892, lng: 51.389 };
  let latSum = 0;
  let lngSum = 0;
  for (const p of points) {
    latSum += p.lat;
    lngSum += p.lng;
  }
  return {
    lat: Number((latSum / points.length).toFixed(6)),
    lng: Number((lngSum / points.length).toFixed(6)),
  };
}

export function isPointInPolygon(point: LatLngPoint, polygon: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function ndviToColor(ndvi: number): string {
  if (ndvi < 0.15) return '#b91c1c'; // Bare soil / severe stress
  if (ndvi < 0.28) return '#ea580c'; // Low vigor
  if (ndvi < 0.42) return '#eab308'; // Moderate / early stage
  if (ndvi < 0.58) return '#84cc16'; // Healthy vegetative
  if (ndvi < 0.72) return '#22c55e'; // Dense healthy canopy
  return '#15803d'; // Peak chlorophyll density
}

export function ndviToLabel(ndvi: number): string {
  if (ndvi < 0.18) return 'خاک لخت / تنش شدید';
  if (ndvi < 0.32) return 'پوشش ضعیف / جوانه‌زنی';
  if (ndvi < 0.48) return 'رشد متوسط';
  if (ndvi < 0.65) return 'سبزینگی مطلوب';
  return 'تراکم و سلامت عالی';
}
