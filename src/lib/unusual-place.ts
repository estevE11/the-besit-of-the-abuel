import { metresBetween, type Place } from "./mapPlaces.js";
type Coordinate = { latitude: number | null; longitude: number | null };
// Infer a usual area only with evidence. Never call it someone's home, and
// ignore GPS jitter or another place they already visit regularly.
export function isUnusualPlace(current: Coordinate, previous: Coordinate[]) {
  if (current.latitude == null || current.longitude == null) return false;
  const groups: Place[] = [];
  for (const point of previous) {
    if (point.latitude == null || point.longitude == null) continue;
    const place = {
      latitude: point.latitude,
      longitude: point.longitude,
      count: 1,
    };
    const group = groups.find((g) => metresBetween(g, place) <= 100);
    if (group) group.count++;
    else groups.push(place);
  }
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const usual = [...groups].sort((a, b) => b.count - a.count)[0];
  if (!usual || usual.count < 3 || usual.count / total < 0.5) return false;
  const position = {
    latitude: current.latitude,
    longitude: current.longitude,
    count: 1,
  };
  return (
    metresBetween(position, usual) > 750 &&
    groups
      .filter((g) => g.count >= 2)
      .every((g) => metresBetween(position, g) > 200)
  );
}
