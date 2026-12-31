export function pushCopy(language: string | null | undefined) {
  return language === "es"
    ? {
        title: "Tu círculo",
        body: "Alguien de tu círculo acaba de registrar una cagada. Abre la app para ponerte al día.",
      }
    : {
        title: "Circle update",
        body: "Someone in your circle just logged a dump. Open the app to catch up.",
      };
}

export type PushEntry = {
  id: string;
  name: string;
  title?: string;
  fake?: boolean;
  blood?: boolean;
  perfect?: boolean;
  tryhard?: boolean;
  terrible_smell?: boolean;
  hasPhoto?: boolean;
  unusualPlace?: boolean;
};
// Stable per entry: retries keep the same joke, different entries get variety.
function variant(seed: string, count: number) {
  let value = 0;
  for (const char of seed)
    value = (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0;
  return value % count;
}
function clean(value: string, limit: number) {
  return Array.from(
    value
      .replace(/[\p{Cc}\p{Cf}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim(),
  )
    .slice(0, limit)
    .join("");
}
export function entryPushCopy(
  language: string | null | undefined,
  entry: PushEntry,
) {
  const es = language === "es";
  const name =
    clean(entry.name, 40) ||
    (es ? "Alguien de tu círculo" : "Someone in your circle");
  const title = clean(entry.title || "", 80);
  const category = entry.fake
    ? "fake"
    : entry.blood
      ? "blood"
      : entry.perfect
        ? "perfect"
        : title
          ? "named"
          : entry.unusualPlace
            ? "away"
            : entry.terrible_smell
              ? "smell"
              : entry.tryhard
                ? "tryhard"
                : "normal";
  const en = {
    fake: [
      "{name} called a false alarm",
      "{name} went, but nothing happened",
      "{name} had a phantom poop",
    ],
    blood: [
      "{name} had a bloody business",
      "{name} logged a bloody chapter",
      "{name} reported blood on the throne",
    ],
    perfect: [
      "{name} has got a perfect!",
      "{name} nailed the perfect poop!",
      "{name} just had a flawless exit!",
    ],
    named: [
      "{name} just gave birth to {title}",
      "{name} proudly presents: {title}",
      "{name} welcomed {title} into the world",
    ],
    away: [
      "{name} just pooped in new territory",
      "{name} took the throne somewhere new",
      "{name} went off the usual poop route",
    ],
    smell: [
      "{name} left a terrible smell",
      "{name} just cleared the bathroom",
      "{name} dropped a fragrant surprise",
    ],
    tryhard: [
      "{name} went full tryhard on the throne",
      "{name} gave it 110% effort",
      "{name} fought for every inch and won",
    ],
    normal: [
      "{name} just took a shit",
      "{name} has lightened the load",
      "{name} just answered nature’s call",
    ],
  };
  const spanish = {
    fake: [
      "{name} ha tenido una falsa alarma",
      "{name} fue, pero no salió nada",
      "{name} ha tenido una cagada fantasma",
    ],
    blood: [
      "{name} ha tenido un asunto sangriento",
      "{name} ha registrado un capítulo con sangre",
      "{name} ha visto sangre en el trono",
    ],
    perfect: [
      "¡{name} ha conseguido una perfecta!",
      "¡{name} ha clavado la cagada perfecta!",
      "¡{name} acaba de tener una salida impecable!",
    ],
    named: [
      "{name} acaba de dar a luz a {title}",
      "{name} presenta con orgullo: {title}",
      "{name} ha dado la bienvenida a {title}",
    ],
    away: [
      "{name} ha cagado en territorio nuevo",
      "{name} ha encontrado un trono nuevo",
      "{name} se ha salido de su ruta habitual",
    ],
    smell: [
      "{name} ha dejado un olor terrible",
      "{name} ha desalojado el baño",
      "{name} ha soltado una sorpresa aromática",
    ],
    tryhard: [
      "{name} lo dio todo en el trono",
      "{name} puso el 110% de esfuerzo",
      "{name} luchó por cada centímetro y ganó",
    ],
    normal: [
      "{name} acaba de cagar",
      "{name} se ha quitado un peso de encima",
      "{name} ha respondido a la llamada de la naturaleza",
    ],
  };
  const options = (es ? spanish : en)[category];
  const heading = options[variant(entry.id, options.length)].replace(
    /\{(name|title)\}/g,
    (_, key) => (key === "name" ? name : title),
  );
  // Keep the title independent of user-supplied names and put the essential
  // personalized sentence first in the body, even in collapsed previews.
  const shortTitles = es
    ? {
        fake: "Falsa alarma",
        blood: "Con sangre",
        perfect: "¡Perfecta!",
        named: "Nuevo nacimiento",
        away: "Territorio nuevo",
        smell: "Olor terrible",
        tryhard: "Esfuerzo épico",
        normal: "Nueva cagada",
      }
    : {
        fake: "False alarm",
        blood: "Bloody business",
        perfect: "Perfect!",
        named: "New arrival",
        away: "New territory",
        smell: "Stink alert",
        tryhard: "Tryhard mode",
        normal: "Shit happens",
      };
  const details: string[] = [];
  if (!entry.fake && title && category !== "named")
    details.push(
      es
        ? `La criatura se llama ${title}.`
        : `The new arrival is called ${title}.`,
    );
  if (!entry.fake && entry.unusualPlace && category !== "away")
    details.push(
      es ? "Esta vez, en territorio nuevo." : "This time, in new territory.",
    );
  if (!entry.fake && entry.perfect && category !== "perfect")
    details.push(
      es ? "Además, marcada como perfecta." : "Also marked as a perfect.",
    );
  if (!entry.fake && entry.terrible_smell && category !== "smell")
    details.push(
      es
        ? "Y con un olor terrible."
        : "And a terrible smell to remember it by.",
    );
  if (!entry.fake && entry.tryhard && category !== "tryhard")
    details.push(
      es
        ? "Y con esfuerzo máximo."
        : "And pure tryhard effort.",
    );
  return {
    title: `${!entry.fake && entry.hasPhoto ? "📷 " : ""}${shortTitles[category]}`,
    body: [/[.!?]$/.test(heading) ? heading : `${heading}.`, ...details].join(
      " ",
    ),
  };
}

export function receivesEntryPush(
  profile: { push_enabled: boolean; push_fake_enabled?: boolean },
  fake: boolean,
) {
  return profile.push_enabled && (!fake || profile.push_fake_enabled === true);
}
