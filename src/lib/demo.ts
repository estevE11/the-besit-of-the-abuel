import {
  localDate,
  browserZone,
  type Entry,
  type Profile,
  type Friend,
} from "./model";
const zone = browserZone();
export const demoProfile: Profile = {
  id: "demo-you",
  display_name: "Alex",
  timezone: zone,
  push_enabled: false,
  avatar_color: "sage",
};
export const demoFriends: Friend[] = [
  {
    id: "demo-jamie",
    display_name: "Jamie",
    timezone: "Europe/Madrid",
    push_enabled: false,
    avatar_color: "peach",
    notify: true,
  },
  {
    id: "demo-sam",
    display_name: "Sam",
    timezone: "America/Chicago",
    push_enabled: false,
    avatar_color: "lavender",
    notify: true,
  },
  {
    id: "demo-robin",
    display_name: "Robin",
    timezone: "Europe/Madrid",
    push_enabled: false,
    avatar_color: "yellow",
    notify: true,
  },
];
export function seedEntries(): Entry[] {
  const entries: Entry[] = [];
  const now = new Date();
  for (let d = 0; d < 145; d++) {
    for (let person = 0; person < 4; person++) {
      if ((d * 3 + person) % 7 === 0) continue;
      const count = (d + person) % 4 === 0 ? 2 : 1;
      for (let n = 0; n < count; n++) {
        const time = new Date(now);
        time.setDate(now.getDate() - d);
        time.setHours(n ? 16 : 8, 12 + person * 7, 0, 0);
        if (d === 0)
          time.setTime(
            now.getTime() - (person + 1) * 29 * 60_000 - n * 180 * 60_000,
          );
        const user = [demoProfile, ...demoFriends][person];
        const fake = (d * 5 + person + n) % 23 === 0;
        const type = [4, 3, 4, 5, 4, 2, 6, 4, 3, 1, 7][
          (d + person * 3 + n) % 11
        ];
        entries.push({
          id: `demo-${d}-${person}-${n}`,
          user_id: user.id,
          occurred_at: time.toISOString(),
          created_at: time.toISOString(),
          local_date: localDate(time.toISOString(), user.timezone),
          timezone: user.timezone,
          title: fake
            ? ""
            : [
                "A fresh start",
                "Business as usual",
                "A moment of peace",
                "The afternoon edition",
              ][(d + person + n) % 4],
          types: fake
            ? []
            : d % 9 === 0
              ? [...new Set([type, 5])].sort()
              : [type],
          rating: fake ? 0 : [4, 5, 3, 4, 5][(d + person + n) % 5],
          blood: false,
          perfect: !fake && (d + person + n) % 4 === 0,
          tryhard: !fake && (d + person + n) % 7 === 0,
          fake,
          terrible_smell: !fake && (d + person) % 6 === 0,
          visibility: "circle",
          location: person === 0 && !fake ? "Home, sweet throne" : null,
          latitude: null,
          longitude: null,
          photo_path: null,
          comment:
            person === 1 && d === 0
              ? "Starting the day on a lighter note."
              : "",
        });
      }
    }
  }
  return entries.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}
export function loadDemo(): Entry[] {
  try {
    const saved = localStorage.getItem("daily-dump-demo-v1");
    return saved ? JSON.parse(saved) : seedEntries();
  } catch {
    return seedEntries();
  }
}
