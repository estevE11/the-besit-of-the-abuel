import type { Entry } from "./model";
export type Place = { latitude: number; longitude: number; count: number };
export function metresBetween(a: Place, b: Place) {
  const rad = Math.PI / 180;
  const dLat = (a.latitude - b.latitude) * rad;
  const dLng = (a.longitude - b.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
// Keep repeat visits together despite small GPS variations. Anchor each group so
// a chain of points cannot bridge two distant homes.
export function placesFor(entries: Entry[]): Place[] {
  const places: Place[] = [];
  for (const entry of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
    if (
      entry.fake ||
      entry.latitude == null ||
      entry.longitude == null ||
      !Number.isFinite(entry.latitude) ||
      !Number.isFinite(entry.longitude)
    )
      continue;
    const point = {
      latitude: entry.latitude,
      longitude: entry.longitude,
      count: 1,
    };
    const nearby = places.find((place) => metresBetween(place, point) <= 40);
    if (nearby) nearby.count++;
    else places.push(point);
  }
  return places;
}
