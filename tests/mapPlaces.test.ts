import { describe, it, expect } from "vitest";
import { placesFor } from "../src/lib/mapPlaces";
import type { Entry } from "../src/lib/model";
const point = (
  id: string,
  latitude: number | null,
  longitude: number | null,
  fake = false,
) => ({ id, latitude, longitude, fake }) as Entry;
describe("repeat-visit groups", () => {
  it("keeps GPS jitter at home together and a different home separate", () => {
    const groups = placesFor([
      point("a", 41.38, 2.17),
      point("b", 41.3801, 2.1701),
      point("c", 41.385, 2.175),
    ]);
    expect(groups.map((group) => group.count)).toEqual([2, 1]);
  });
  it("excludes false alarms and missing GPS without treating zero as missing", () => {
    expect(
      placesFor([
        point("a", 0, 0),
        point("b", null, null),
        point("c", 1, 1, true),
      ]),
    ).toEqual([{ latitude: 0, longitude: 0, count: 1 }]);
  });
  it("cannot bridge distant homes through a chain of GPS samples", () => {
    expect(
      placesFor([
        point("a", 0, 0),
        point("b", 0, 0.0003),
        point("c", 0, 0.0006),
      ]).map((group) => group.count),
    ).toEqual([2, 1]);
  });
});
