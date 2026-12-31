import { t as tr, tx, getLocale } from "../lib/language";
import { useState, useRef, useEffect, useId, useMemo } from "react";
import {
  Camera,
  ImagePlus,
  Star,
  MapPin,
  X,
  ArrowUpRight,
  LockKeyhole,
  ChevronDown,
  Check,
  LoaderCircle,
  LocateFixed,
  RotateCcw,
} from "lucide-react";
import CameraCapture from "./CameraCapture";
import { preparePhoto } from "../lib/photo";
import { PinMap } from "./PinMap";
import { currentLocation } from "../lib/geolocation";
import { Stool } from "./Art";
import { supabase } from "../lib/supabase";
import {
  loadDraft,
  loadDraftPhoto,
  saveDraftPhoto,
  clearDraftPhoto,
  saveDraft,
  clearDraft,
  isDraftPristine,
  type LogDraft,
} from "../lib/draft";
import {
  TYPES,
  browserZone,
  localInput,
  toInstant,
  entrySchema,
  type Entry,
  type EntryInput,
} from "../lib/model";

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`switch ${checked ? "on" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={tr(label)}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}
type Props = {
  save: (input: EntryInput, photo?: Blob) => Promise<void>;
  entry?: Entry;
  onDone?: () => void;
  defaultZone?: string;
  draftKeyId?: string;
};
export default function LogForm({
  save,
  entry,
  onDone,
  defaultZone,
  draftKeyId,
}: Props) {
  const restoredRef = useRef<LogDraft | null | undefined>(undefined);
  if (restoredRef.current === undefined) {
    restoredRef.current = !entry && draftKeyId ? loadDraft(draftKeyId) : null;
  }
  const draft = restoredRef.current;
  const initialZone =
    entry?.timezone || draft?.zone || defaultZone || browserZone();
  const [zone, setZone] = useState(initialZone);
  const [date, setDate] = useState(
    draft?.date ||
      localInput(entry?.occurred_at || new Date().toISOString(), initialZone),
  );
  const [dateEdited, setDateEdited] = useState(
    entry ? true : draft?.dateEdited || false,
  );
  const [editDate, setEditDate] = useState(false);
  const [ambiguity, setAmbiguity] = useState<"reject" | "earlier" | "later">(
    draft?.ambiguity || "reject",
  );
  const [types, setTypes] = useState<number[]>(
    entry?.types || draft?.types || [],
  );
  const [rating, setRating] = useState(entry?.rating ?? draft?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState(entry?.title ?? draft?.title ?? "");
  const [comment, setComment] = useState(
    entry?.comment ?? draft?.comment ?? "",
  );
  const [blood, setBlood] = useState(entry?.blood ?? draft?.blood ?? false);
  const [perfect, setPerfect] = useState(
    entry?.perfect ?? draft?.perfect ?? false,
  );
  const [tryhard, setTryhard] = useState(
    entry?.tryhard ?? draft?.tryhard ?? false,
  );
  const [fake, setFake] = useState(entry?.fake ?? draft?.fake ?? false);
  const [smell, setSmell] = useState(
    entry?.terrible_smell ?? draft?.smell ?? false,
  );
  const [locationEnabled, setLocationEnabled] = useState(
    entry
      ? !!entry.location || entry.latitude != null
      : (draft?.locationEnabled ?? true),
  );
  const [locationNote, setLocationNote] = useState("");
  const [location, setLocation] = useState(
    entry?.location ?? draft?.location ?? "",
  );
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(
    entry
      ? entry.latitude != null && entry.longitude != null
        ? { latitude: entry.latitude, longitude: entry.longitude }
        : null
      : (draft?.coords ?? null),
  );
  const coordsRef = useRef(coords);
  coordsRef.current = coords;
  const [finding, setFinding] = useState(false);
  const [visibility, setVisibility] = useState<"circle" | "private">(
    entry?.visibility || draft?.visibility || "circle",
  );
  const [photo, setPhoto] = useState<Blob>();
  const [preparingPhoto, setPhotoBusy] = useState(false);
  const [restoringPhoto, setRestoringPhoto] = useState(
    !!(!entry && draftKeyId && draft),
  );
  const photoBusy = preparingPhoto || restoringPhoto;
  const [photoError, setPhotoError] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [existingPhoto, setExistingPhoto] = useState(entry?.photo_path || null);
  const [existingPhotoPreview, setExistingPhotoPreview] = useState("");
  const ratingHintId = useId();
  const pickerTitleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const idRef = useRef(entry?.id || draft?.id || crypto.randomUUID());
  const skipNextPersistRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!photo) {
      setPhotoUrl("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  useEffect(() => {
    if (entry || !draftKeyId || !draft) return;
    let active = true;
    loadDraftPhoto(draftKeyId, draft.id)
      .then((blob) => {
        if (active) setPhoto(blob);
      })
      .catch(() => {
        if (active)
          setPhotoError(
            tr("Could not restore the draft picture. Please attach it again."),
          );
      })
      .finally(() => {
        if (active) setRestoringPhoto(false);
      });
    return () => {
      active = false;
    };
  }, [entry, draftKeyId, draft]);
  useEffect(() => {
    if (entry || !draftKeyId || restoringPhoto) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    const snapshot: LogDraft = {
      id: idRef.current,
      date,
      dateEdited,
      zone,
      ambiguity,
      types,
      rating,
      title,
      comment,
      blood,
      perfect,
      tryhard,
      fake,
      smell,
      locationEnabled,
      location,
      coords,
      visibility,
    };
    if (isDraftPristine(snapshot) && !photo) {
      clearDraft(draftKeyId);
      return;
    }
    saveDraft(draftKeyId, snapshot);
  }, [
    entry,
    draftKeyId,
    date,
    dateEdited,
    zone,
    ambiguity,
    types,
    rating,
    title,
    comment,
    blood,
    perfect,
    tryhard,
    fake,
    smell,
    locationEnabled,
    location,
    coords,
    visibility,
    photo,
    restoringPhoto,
  ]);
  useEffect(() => {
    const dialog = pickerRef.current;
    if (!dialog) return;
    if (pickerOpen && !dialog.open) dialog.showModal();
    else if (!pickerOpen && dialog.open) dialog.close();
  }, [pickerOpen]);
  useEffect(() => {
    if (dateEdited) return;
    const timer = window.setInterval(
      () => setDate(localInput(new Date().toISOString(), zone)),
      30_000,
    );
    return () => window.clearInterval(timer);
  }, [zone, dateEdited]);
  function changeZone(next: string) {
    try {
      const instant = dateEdited
        ? toInstant(date, zone, ambiguity)
        : new Date().toISOString();
      setDate(localInput(instant, next));
      setZone(next);
      setAmbiguity("reject");
    } catch (error) {
      setError((error as Error).message);
    }
  }
  function removeDraftPhoto() {
    setPhoto(undefined);
    if (!entry && draftKeyId) void clearDraftPhoto(draftKeyId).catch(() => {});
  }
  function reset() {
    skipNextPersistRef.current = true;
    if (!entry && draftKeyId) clearDraft(draftKeyId);
    setTypes([]);
    setRating(0);
    setTitle("");
    setComment("");
    setBlood(false);
    setPerfect(false);
    setTryhard(false);
    setFake(false);
    setSmell(false);
    setLocationEnabled(true);
    setLocation("");
    setCoords(null);
    removeDraftPhoto();
    setPhotoError("");
    setExistingPhoto(null);
    setExistingPhotoPreview("");
    setDateEdited(false);
    setEditDate(false);
    setAmbiguity("reject");
    setVisibility("circle");
    setDate(localInput(new Date().toISOString(), zone));
    idRef.current = crypto.randomUUID();
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || photoBusy) return;
    setError("");
    setLocationNote("");
    setBusy(true);
    try {
      const occurred_at = dateEdited
        ? toInstant(date, zone, ambiguity)
        : new Date().toISOString();
      const input = entrySchema.parse({
        id: idRef.current,
        occurred_at,
        timezone: zone,
        title,
        comment,
        types: fake ? [] : types,
        rating,
        blood,
        perfect,
        tryhard,
        fake,
        terrible_smell: smell,
        visibility,
        location: locationEnabled ? location.trim() || null : null,
        latitude: locationEnabled ? (coords?.latitude ?? null) : null,
        longitude: locationEnabled ? (coords?.longitude ?? null) : null,
        photo_path: existingPhoto?.startsWith("data:") ? null : existingPhoto,
      });
      let locationMissed = false;
      if (!entry && !fake && locationEnabled) {
        setFinding(true);
        try {
          const captured = await currentLocation();
          input.latitude = captured.latitude;
          input.longitude = captured.longitude;
          input.location ||= `${captured.latitude.toFixed(5)}, ${captured.longitude.toFixed(5)}`;
        } catch {
          locationMissed = !coords;
        } finally {
          setFinding(false);
        }
      }
      input.location_shared =
        !fake &&
        locationEnabled &&
        visibility === "circle" &&
        (!entry || !!entry.location_shared) &&
        input.latitude != null &&
        input.longitude != null;
      // Demo attachments live on this device; live photos always use storage paths.
      if (existingPhoto?.startsWith("data:")) input.photo_path = existingPhoto;
      await save(input, photo);
      if (entry) onDone?.();
      else {
        reset();
        if (input.latitude != null && input.longitude != null)
          setCoords({ latitude: input.latitude, longitude: input.longitude });
        setSaved(true);
        if (locationMissed)
          setLocationNote(
            tr(
              "Saved without GPS. Allow location access in your browser to add pins next time.",
            ),
          );
        timerRef.current = setTimeout(() => setSaved(false), 3500);
      }
    } catch (error) {
      const issue = (error as { issues?: { message: string }[] }).issues?.[0]
        ?.message;
      setError(
        issue || (error as Error).message || tr("Could not save your entry."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function choosePhoto(file?: File) {
    if (!file) {
      setPhotoError(
        tr("No photo was returned. Please try taking the photo again."),
      );
      return;
    }
    setPhotoError("");
    setError("");
    setPhotoBusy(true);
    try {
      const blob = await preparePhoto(file);
      if (!entry && draftKeyId) {
        try {
          await saveDraftPhoto(draftKeyId, idRef.current, blob);
        } catch {
          setPhotoError(
            tr(
              "This picture could not be saved in your draft. Keep this page open until you log it.",
            ),
          );
        }
      }
      setPhoto(blob);
    } catch (error) {
      setPhotoError(
        (error as Error).message || tr("Could not prepare this picture."),
      );
    }
    setPhotoBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }
  async function geolocate() {
    setFinding(true);
    try {
      const position = await currentLocation();
      setCoords(position);
      setLocationEnabled(true);
      setLocationNote("");
    } catch {
      setLocationNote(
        tr("Location unavailable. You can still log without GPS."),
      );
    } finally {
      setFinding(false);
    }
  }
  useEffect(() => {
    if (entry || coordsRef.current || !locationEnabled) return;
    let active = true;
    setFinding(true);
    currentLocation()
      .then((position) => {
        if (active && !coordsRef.current) setCoords(position);
      })
      .catch(() => {
        if (active)
          setLocationNote(
            tr("Location unavailable. You can still log without GPS."),
          );
      })
      .finally(() => {
        if (active) setFinding(false);
      });
    return () => {
      active = false;
    };
  }, [entry?.id]);
  const currentPlace = useMemo(
    () => (coords ? [{ ...coords, count: 1 }] : []),
    [coords],
  );
  useEffect(() => {
    let active = true;
    if (!existingPhoto) {
      setExistingPhotoPreview("");
      return;
    }
    if (existingPhoto.startsWith("data:")) {
      setExistingPhotoPreview(existingPhoto);
      return;
    }
    supabase?.storage
      .from("entry-photos")
      .createSignedUrl(existingPhoto, 300)
      .then(({ data }) => {
        if (active && data) setExistingPhotoPreview(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [existingPhoto]);
  const zones = Array.from(
    new Set([
      zone,
      browserZone(),
      "Europe/Madrid",
      "America/Chicago",
      "Europe/London",
      "America/New_York",
      "America/Los_Angeles",
      "UTC",
      ...(Intl.supportedValuesOf?.("timeZone") || []),
    ]),
  );
  let displayedInstant = new Date().toISOString();
  if (dateEdited) {
    try {
      displayedInstant = toInstant(date, zone, ambiguity);
    } catch {}
  }
  const dateLabel = new Intl.DateTimeFormat(getLocale(), {
    timeZone: zone,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(new Date(displayedInstant));
  const timeLabel = new Intl.DateTimeFormat(getLocale(), {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(displayedInstant));
  const photoSource = photoUrl || existingPhotoPreview;
  const flags = [
    {
      id: "blood",
      label: tr("Blood"),
      accessible: tr("Blood"),
      value: blood,
      set: setBlood,
    },
    {
      id: "perfect",
      label: tr("Perfect"),
      accessible: tr("A perfect poop"),
      value: perfect,
      set: setPerfect,
    },
    {
      id: "fake",
      label: tr("Fake"),
      accessible: tr("False alarm (fake)"),
      value: fake,
      set: setFake,
    },
    {
      id: "smell",
      label: tr("Terrible smell"),
      accessible: tr("Terrible smell"),
      value: smell,
      set: setSmell,
    },
    {
      id: "tryhard",
      label: tr("Tryhard"),
      accessible: tr("Tryhard"),
      value: tryhard,
      set: setTryhard,
    },
  ];
  return (
    <form
      className="sketch-log"
      aria-label={entry ? tr("Edit your entry") : tr("Log a shit")}
      onSubmit={submit}
      ref={formRef}
    >
      <h1 className="sr-only">
        {entry ? tr("Edit your entry") : tr("Log a shit")}
      </h1>
      <button
        className="sketch-date"
        type="button"
        aria-label={tr("Edit date and timezone")}
        aria-expanded={editDate}
        disabled={fake || busy}
        onClick={() => setEditDate(!editDate)}
      >
        <span>
          {dateLabel} - {timeLabel}
        </span>
        <ChevronDown size={14} />
        <small>
          {zone.split("/").pop()?.replaceAll("_", " ")} ·{" "}
          {dateEdited ? tr("Edited") : tr("Auto")}
        </small>
      </button>
      {editDate && (
        <fieldset
          className="sketch-date-editor"
          disabled={fake || busy || photoBusy}
        >
          <label>
            {tr("Date & time")}
            <input
              type="datetime-local"
              value={date}
              required
              onChange={(event) => {
                setDate(event.target.value);
                setDateEdited(true);
              }}
            />
          </label>
          <label>
            {tr("Timezone")}
            <select
              value={zone}
              onChange={(event) => changeZone(event.target.value)}
            >
              {zones.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="sketch-dst">
            {tr("If a clock change repeats this time")}
            <select
              value={ambiguity}
              onChange={(event) =>
                setAmbiguity(event.target.value as typeof ambiguity)
              }
            >
              <option value="reject">{tr("Ask me to choose")}</option>
              <option value="earlier">{tr("First occurrence")}</option>
              <option value="later">{tr("Second occurrence")}</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setDateEdited(false);
              setDate(localInput(new Date().toISOString(), zone));
              setAmbiguity("reject");
            }}
          >
            <RotateCcw size={14} />
            {tr("Use now")}
          </button>
        </fieldset>
      )}
      <fieldset
        className="sketch-main-fields"
        disabled={fake || busy || photoBusy}
      >
        <div
          className="sketch-stars"
          role="group"
          aria-label={tr("Rating from 0 to 5")}
          aria-describedby={ratingHintId}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              type="button"
              key={value}
              aria-label={tx("Rate {0} {1}", [
                value,
                value === 1 ? tr("star") : tr("stars"),
              ])}
              aria-pressed={rating === value}
              onMouseEnter={() => setHover(value)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(rating === value ? 0 : value)}
            >
              <Star
                className={
                  (hover || rating) >= value ? "sketch-star-filled" : ""
                }
              />
            </button>
          ))}
        </div>
        <span id={ratingHintId} className="sr-only">
          {tr("Tap your selected star again to clear the rating.")}
        </span>
        <label className="sketch-name">
          <span className="sr-only">{tr("Give it a name")}</span>
          <input
            aria-label={tr("Give it a name")}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={tr("Name")}
            maxLength={80}
          />
        </label>
        <div className="sketch-media-row">
          <button
            type="button"
            className={`sketch-media-tile sketch-type-tile ${types.length ? "has-types" : ""}`}
            aria-label={tr("Choose Bristol types")}
            aria-haspopup="dialog"
            onClick={() => setPickerOpen(true)}
          >
            <span className="sketch-tile-label">{tr("Type")}</span>
            {types.length > 0 && (
              <span className="sketch-type-art">
                {types.map((value) => (
                  <Stool key={value} type={value} />
                ))}
              </span>
            )}
            {types.length > 0 ? (
              <span className="sketch-tile-value">{types.join(" + ")}</span>
            ) : (
              <span className="sketch-tile-help">
                {tr("Choose one or more")}
              </span>
            )}
          </button>
          <div className="sketch-photo-slot">
            <button
              type="button"
              className={`sketch-media-tile sketch-photo-tile ${photoSource || existingPhoto ? "has-photo" : ""}`}
              aria-label={tr(
                photoSource || existingPhoto
                  ? "Change picture"
                  : "Add a picture",
              )}
              onClick={() => setCameraOpen(true)}
            >
              {photoSource ? (
                <img src={photoSource} alt={tr("Your private attachment")} />
              ) : existingPhoto ? (
                <LockKeyhole size={32} />
              ) : null}
              <span className="sketch-tile-label">{tr("Photo")}</span>
              {photoBusy && (
                <span className="sketch-photo-progress" role="status">
                  <LoaderCircle size={24} className="spin" />
                  {tr("Preparing photo…")}
                </span>
              )}
              {!photoSource && (
                <span className="sketch-tile-help">
                  {existingPhoto ? (
                    tr("Private picture attached")
                  ) : (
                    <>
                      <Camera size={14} /> {tr("Take photo")}
                    </>
                  )}
                </span>
              )}
            </button>
            <label className="sketch-gallery-button">
              <ImagePlus size={14} />
              {tr("Choose from gallery")}
              <input
                ref={inputRef}
                className="sketch-native-photo-input"
                type="file"
                accept="image/*"
                aria-label={tr("Choose an optional picture")}
                onChange={(event) => choosePhoto(event.target.files?.[0])}
              />
            </label>
            {(photoUrl || existingPhoto) && (
              <button
                type="button"
                className="sketch-remove-photo"
                aria-label={tr("Remove picture")}
                onClick={() => {
                  removeDraftPhoto();
                  setPhotoError("");
                  setExistingPhoto(null);
                  setExistingPhotoPreview("");
                }}
              >
                <X size={17} />
              </button>
            )}
          </div>
          {photoError && (
            <p className="sketch-photo-error" role="alert">
              {photoError}
            </p>
          )}
        </div>
      </fieldset>
      <div className="sketch-flag-grid">
        {flags.map((flag) => (
          <button
            type="button"
            key={flag.id}
            className={`sketch-flag sketch-flag-${flag.id} ${flag.value ? "is-on" : ""}`}
            role="switch"
            aria-label={flag.accessible}
            aria-checked={flag.value}
            disabled={busy || photoBusy || (fake && flag.id !== "fake")}
            onClick={() => flag.set(!flag.value)}
          >
            <span>{flag.label}</span>
            <span className="sketch-flag-indicator" aria-hidden="true">
              {flag.value && <Check size={18} />}
            </span>
          </button>
        ))}
      </div>
      {fake && (
        <p className="sketch-fake-note">
          {tr(
            "We’ll save only the time and that it was a false alarm. Your other inputs won’t be included.",
          )}
        </p>
      )}
      <fieldset
        className="sketch-extra-fields"
        disabled={fake || busy || photoBusy}
      >
        <label className="sketch-comment">
          <span className="sr-only">{tr("Comment")}</span>
          <textarea
            aria-label={tr("Comment")}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={tr("Comment")}
            maxLength={1000}
            rows={1}
          />
        </label>
        <div className={`sketch-location ${locationEnabled ? "is-on" : ""}`}>
          {locationEnabled && <PinMap places={currentPlace} current />}
          <button
            className="sketch-map-button"
            type="button"
            role="switch"
            disabled={busy}
            aria-label={tr("Add a location")}
            aria-checked={locationEnabled}
            onClick={() => setLocationEnabled(!locationEnabled)}
          >
            <span className="sketch-location-caption">
              <MapPin size={14} />
              <span>
                {locationEnabled
                  ? location || tr("Location")
                  : tr("Add a location")}
              </span>
              <span className="sketch-location-status">
                {locationEnabled ? <Check size={15} /> : "+"}
              </span>
            </span>
          </button>
          {locationEnabled && (
            <div className="sketch-location-editor">
              {!entry && (
                <small>
                  {tr(
                    "GPS is added automatically when you save. Turn location off to skip it.",
                  )}
                </small>
              )}
              <input
                aria-label={tr("Location name")}
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                }}
                placeholder={tr("Home, office, that one café…")}
                maxLength={160}
              />
              <button type="button" onClick={geolocate} disabled={finding}>
                {finding ? (
                  <LoaderCircle size={15} className="spin" />
                ) : (
                  <LocateFixed size={15} />
                )}{" "}
                {tr("Use my location")}
              </button>
              {coords && (
                <small>
                  {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
                </small>
              )}
            </div>
          )}
        </div>
      </fieldset>
      {locationNote && <p className="sketch-location-note">{locationNote}</p>}
      {error && (
        <div className="sketch-error" role="alert">
          {tr(error)}
        </div>
      )}
      <div className="sketch-submit-row">
        <label className="sketch-audience">
          <LockKeyhole size={12} />
          <select
            disabled={busy}
            aria-label={tr("Who can see this entry")}
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as "circle" | "private")
            }
          >
            <option value="circle">{tr("Share with your circle")}</option>
            <option value="private">{tr("Only me")}</option>
          </select>
        </label>
        <button
          className="sketch-save"
          type="submit"
          disabled={busy || photoBusy}
        >
          {photoBusy ? (
            <>
              <LoaderCircle size={17} className="spin" />
              {tr("Preparing photo…")}
            </>
          ) : busy ? (
            <>
              <LoaderCircle size={17} className="spin" />
              {finding ? tr("Finding location…") : tr("Saving…")}
            </>
          ) : saved ? (
            <>
              <Check size={18} />
              {tr("Safely logged")}
            </>
          ) : (
            <>
              {entry
                ? tr("Save changes")
                : fake
                  ? tr("Log false alarm")
                  : tr("Log this shit")}
              <ArrowUpRight size={19} />
            </>
          )}
        </button>
      </div>
      <p className="sketch-privacy">
        <LockKeyhole size={10} />
        {tr(
          "Location is captured when you log. Circle entries share new map pins with friends. Photos stay private.",
        )}
      </p>
      {cameraOpen && (
        <CameraCapture
          onCapture={choosePhoto}
          onClose={() => setCameraOpen(false)}
        />
      )}
      <dialog
        ref={pickerRef}
        className="sketch-type-picker"
        aria-labelledby={pickerTitleId}
        onCancel={() => setPickerOpen(false)}
      >
        <div className="sketch-picker-heading">
          <div>
            <h2 id={pickerTitleId}>{tr("Type")}</h2>
            <p>{tr("Choose one or more")}</p>
          </div>
          <button
            type="button"
            aria-label={tr("Close type picker")}
            onClick={() => setPickerOpen(false)}
          >
            <X size={25} />
          </button>
        </div>
        <div
          className="sketch-bristol-grid"
          role="group"
          aria-label={tr("Select all Bristol types that apply")}
        >
          {TYPES.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`sketch-bristol-option ${types.includes(item.id) ? "is-selected" : ""}`}
              aria-label={tx("Type {0}: {1}. {2}", [
                item.id,
                tr(item.title),
                tr(item.description),
              ])}
              aria-pressed={types.includes(item.id)}
              title={tr(item.description)}
              onClick={() =>
                setTypes((current) =>
                  current.includes(item.id)
                    ? current.filter((value) => value !== item.id)
                    : [...current, item.id].sort(),
                )
              }
            >
              <span className="sketch-type-check" aria-hidden="true">
                {types.includes(item.id) && <Check size={15} />}
              </span>
              <Stool type={item.id} />
              <span className="sketch-bristol-name">{tr(item.title)}</span>
              <span className="sketch-type-number">{item.id}</span>
            </button>
          ))}
        </div>
        <div className="sketch-picker-footer">
          <span>
            {types.length
              ? tx(
                  types.length === 1
                    ? "{0} type selected"
                    : "{0} types selected",
                  [types.length],
                )
              : tr("Pick at least one type")}
          </span>
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            disabled={!types.length}
          >
            {tr("That’s my shit")}
            <Check size={18} />
          </button>
        </div>
      </dialog>
    </form>
  );
}
