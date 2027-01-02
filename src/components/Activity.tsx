import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { useState } from "react";
import {
  ArrowUpRight,
  Sparkles,
  Ghost,
  Star,
  LockKeyhole,
  Pencil,
  Trash2,
  Hand,
  ChevronRight,
  ChevronLeft,
  MapPin,
  ImageIcon,
  Flame,
} from "lucide-react";
import { Avatar, Stool } from "./Art";
import {
  displayDate,
  relativeTime,
  localDate,
  TYPES,
  type Entry,
  type Profile,
  type Page,
} from "../lib/model";
import type { AppData } from "../lib/useData";
import Modal from "./Modal";
import { supabase } from "../lib/supabase";
import { StatStrip, WeeklyCard } from "./Stats";
import { recapPeriod } from "../lib/recaps";
export function ActivityItem({
  entry,
  person,
  compact = false,
  onClick,
}: {
  entry: Entry;
  person: Profile;
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className={`activity-item ${compact ? "compact" : ""}`}
      onClick={onClick}
    >
      <Avatar name={person.display_name} color={person.avatar_color} />
      <div className="activity-copy">
        <strong>
          {person.display_name}
          <span>
            {entry.fake ? tr("had a false alarm") : tr("logged a dump")}
          </span>
        </strong>
        <div>
          <span>{relativeTime(entry.occurred_at)}</span>
          <span className="activity-dot">·</span>
          <span>
            {entry.fake
              ? tr("A brave attempt")
              : tx("Type {0}", [entry.types.join(" + ")])}
          </span>
          {entry.perfect && <Sparkles size={12} />}
        </div>
      </div>
      {entry.fake ? (
        <Ghost size={19} className="muted" />
      ) : (
        <span className="activity-rating">
          <Star size={12} />
          {entry.rating}
        </span>
      )}
    </button>
  );
}
export function RecentActivity({
  data,
  navigate,
  openEntry,
}: {
  data: AppData;
  navigate: (page: Page) => void;
  openEntry: (entry: Entry) => void;
}) {
  const people = [data.profile, ...data.friends];
  const recent = data.entries
    .filter(
      (e) =>
        e.user_id !== data.profile.id && people.some((p) => p.id === e.user_id),
    )
    .slice(0, 3);
  return (
    <section className="aside-card activity-card">
      <div className="aside-heading">
        <h3>{tr("Meanwhile, in the circle")}</h3>
        <span className="live-dot" title={tr("Refreshes live")} />
      </div>
      <p className="aside-subtitle">{tr("Good company. Regular updates.")}</p>
      {recent.length ? (
        recent.map((entry) => (
          <ActivityItem
            key={entry.id}
            entry={entry}
            person={people.find((p) => p.id === entry.user_id)!}
            compact
            onClick={() => openEntry(entry)}
          />
        ))
      ) : (
        <div className="empty-mini">
          {tr("It’s quiet here. Invite your friends to get things moving.")}
        </div>
      )}
      <button className="aside-link" onClick={() => navigate("feed")}>
        {tr("See what’s going down")}
        <ArrowUpRight size={15} />
      </button>
    </section>
  );
}
export function Feed({
  data,
  openEntry,
  onEdit,
}: {
  data: AppData;
  openEntry: (e: Entry) => void;
  onEdit: (e: Entry) => void;
}) {
  const [person, setPerson] = useState("all");
  const [limit, setLimit] = useState(15);
  const [filter, setFilter] = useState("all");
  const [deleteEntry, setDeleteEntry] = useState<Entry | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const week = recapPeriod("week", data.profile.timezone, weekOffset);
  const selectedEntries = data.entries.filter((entry) => {
    const date = localDate(entry.occurred_at, data.profile.timezone);
    return date >= week.start && date <= week.end;
  });
  function moveWeek(direction: number) {
    setWeekOffset((offset) => Math.min(0, offset + direction));
    setLimit(15);
  }

  const people = [data.profile, ...data.friends];
  const personal = data.entries.filter(
    (entry) => entry.user_id === data.profile.id,
  );
  const visible = selectedEntries.filter(
    (e) =>
      people.some((p) => p.id === e.user_id) &&
      (person === "all" || e.user_id === person) &&
      (filter === "all" ||
        (filter === "perfect" && e.perfect) ||
        (filter === "fake" && e.fake)),
  );
  return (
    <div className="feed-view">
      <h1 className="sr-only">{tr("Feed")}</h1>
      <div
        className="feed-week-navigation"
        role="group"
        aria-label={tr("Feed week")}
      >
        <button
          type="button"
          aria-label={tr("Previous week")}
          onClick={() => moveWeek(-1)}
        >
          <ChevronLeft size={20} />
        </button>
        <span className="feed-week-label" aria-live="polite" title={week.label}>
          {week.isCurrent ? tr("This week") : week.label}
        </span>
        <button
          type="button"
          aria-label={tr("Next week")}
          disabled={week.isCurrent}
          onClick={() => moveWeek(1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
      <section
        className="feed-personal-summary"
        aria-label={tr("Your personal summary")}
      >
        <StatStrip entries={personal} zone={data.profile.timezone} compact />
      </section>
      <section
        className="feed-weekly-summary"
        aria-label={tr("Your weekly summary")}
      >
        <WeeklyCard
          entries={personal}
          zone={data.profile.timezone}
          weekStart={week.start}
        />
      </section>
      <div className="feed-toolbar">
        <div className="segmented">
          {["all", "perfect", "fake"].map((f) => (
            <button
              key={f}
              className={filter === f ? "active" : ""}
              onClick={() => {
                setFilter(f);
                setLimit(15);
              }}
            >
              {f === "all"
                ? tr("All the action")
                : f === "perfect"
                  ? tr("Perfect poops")
                  : tr("False alarms")}
            </button>
          ))}
        </div>
        <select
          aria-label={tr("Filter by friend")}
          value={person}
          onChange={(e) => {
            setPerson(e.target.value);
            setLimit(15);
          }}
        >
          <option value="all">{tr("The whole circle")}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id === data.profile.id ? tr("You") : p.display_name}
            </option>
          ))}
        </select>
      </div>
      <div className="feed-list">
        {visible.slice(0, limit).map((entry) => {
          const p = people.find((p) => p.id === entry.user_id)!;
          const own = entry.user_id === data.profile.id;
          const cheers = data.reactions.filter((r) => r.entry_id === entry.id);
          const reacted = cheers.some((r) => r.user_id === data.profile.id);
          return (
            <article
              className="feed-entry"
              key={entry.id}
              data-entry-id={entry.id}
            >
              <div className="feed-entry-top">
                <Avatar name={p.display_name} color={p.avatar_color} />
                <div>
                  <strong>{own ? tr("You") : p.display_name}</strong>
                  <span>
                    {displayDate(entry.occurred_at, data.profile.timezone, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {relativeTime(entry.occurred_at)}
                  </span>
                </div>
                {entry.visibility === "private" && (
                  <span className="pill">
                    <LockKeyhole size={11} />
                    {tr("Only you")}
                  </span>
                )}
                {own && (
                  <div className="feed-entry-actions">
                    <button
                      className="icon-button"
                      aria-label={tr("Edit entry")}
                      title={tr("Edit entry")}
                      onClick={() => onEdit(entry)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button danger-text"
                      aria-label={tr("Delete entry")}
                      title={tr("Delete entry")}
                      onClick={() => setDeleteEntry(entry)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
              <button
                className="feed-entry-content"
                onClick={() => openEntry(entry)}
              >
                <div className={`feed-stool ${entry.fake ? "fake" : ""}`}>
                  {entry.fake ? (
                    <Ghost size={36} />
                  ) : (
                    <div className="mixed-stools">
                      {entry.types.map((t) => (
                        <Stool key={t} type={t} />
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <h3>
                    {entry.fake
                      ? tr("Much ado about nothing.")
                      : entry.title || tr("Another one for the books.")}
                  </h3>
                  <p>
                    {entry.fake
                      ? tr("False alarm. Still part of the story.")
                      : `${entry.types.length > 1 ? tr("Types") : tr("Type")} ${entry.types.join(" + ")} · ${entry.types.length > 1 ? tr("A mixed bag") : tr(TYPES[entry.types[0] - 1].title)}`}
                  </p>
                  {entry.comment && <blockquote>{entry.comment}</blockquote>}
                </div>
                <ChevronRight size={18} />
              </button>
              <div className="feed-entry-bottom">
                <div className="entry-badges">
                  {!entry.fake && (
                    <span className="rating-badge">
                      <Star size={13} />
                      {entry.rating}/5
                    </span>
                  )}
                  {entry.perfect && (
                    <span className="perfect-badge">
                      <Sparkles size={12} />
                      {tr("Perfect")}
                    </span>
                  )}
                  {entry.tryhard && (
                    <span className="tryhard-badge">
                      <Flame size={12} />
                      {tr("Tryhard")}
                    </span>
                  )}
                  {entry.terrible_smell && (
                    <span className="smell-badge">{tr("Very fragrant")}</span>
                  )}
                  {entry.photo_path && (
                    <span className="pill">
                      <ImageIcon size={13} />
                      {tr("Photo")}
                    </span>
                  )}
                  {entry.blood && (
                    <span className="blood-badge">{tr("Blood noted")}</span>
                  )}
                </div>
                <button
                  className={`cheers-button ${reacted ? "active" : ""}`}
                  aria-label={
                    reacted ? tr("Remove high five") : tr("Give a high five")
                  }
                  onClick={() => data.react(entry.id).catch(() => {})}
                >
                  <Hand size={15} />
                  {cheers.length || tr("High five")}
                </button>
              </div>
            </article>
          );
        })}
        {!visible.length && (
          <div className="empty-state">
            <Ghost size={38} />
            <h3>{tr("Nothing going down. Yet.")}</h3>
            <p>{tr("No logs match this week and your filters.")}</p>
          </div>
        )}
      </div>
      {visible.length > limit && (
        <button
          className="secondary-button load-more"
          onClick={() => setLimit((n) => n + 15)}
        >
          {tr("A little more history")}
        </button>
      )}
      {deleteEntry && (
        <DeleteEntryConfirmation
          entry={deleteEntry}
          onClose={() => setDeleteEntry(null)}
          onDelete={() => data.remove(deleteEntry)}
        />
      )}
      <p className="view-footnote">
        {tr("Times shown in ")}
        {data.profile.timezone}
        {tr(". Every entry keeps its original timezone.")}
      </p>
    </div>
  );
}
function DeleteEntryConfirmation({
  entry,
  onClose,
  onDelete,
}: {
  entry: Entry;
  onClose: () => void;
  onDelete: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      title={tr("Delete this log?")}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {entry.title && (
        <p>
          <strong>{entry.title}</strong>
        </p>
      )}
      <p>
        {tr(
          "This removes the log from your feed, stats and map. Notifications already delivered won’t be recalled.",
        )}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {tr(error)}
        </p>
      )}
      <div className="delete-entry-actions">
        <button className="secondary-button" disabled={busy} onClick={onClose}>
          {tr("Cancel")}
        </button>
        <button
          className="danger-button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onDelete();
              onClose();
            } catch (error) {
              setError((error as Error).message);
              setBusy(false);
            }
          }}
        >
          <Trash2 size={16} />
          {tr(busy ? "Deleting…" : "Delete entry")}
        </button>
      </div>
    </Modal>
  );
}
export function EntryDetails({
  entry,
  person,
  own,
  onClose,
  onEdit,
  onDelete,
}: {
  entry: Entry;
  person: Profile;
  own: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const [photo, setPhoto] = useState(
    entry.photo_path?.startsWith("data:") ? entry.photo_path : "",
  );
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function showPhoto() {
    if (!entry.photo_path || !supabase) return;
    const { data, error } = await supabase.storage
      .from("entry-photos")
      .createSignedUrl(entry.photo_path, 60);
    if (error) setError(error.message);
    else setPhoto(data.signedUrl);
  }
  return (
    <Modal title={tr("A moment in history")} onClose={onClose}>
      <div className="entry-detail">
        <div className="entry-detail-art">
          {entry.fake ? <Ghost size={65} /> : <Stool type={entry.types[0]} />}
        </div>
        <span className="eyebrow">
          {entry.fake
            ? tr("FALSE ALARM")
            : `${entry.types.length > 1 ? tr("TYPES") : tr("TYPE")} ${entry.types.join(" + ")} · ${entry.types.length > 1 ? tr("A MIXED BAG") : tr(TYPES[entry.types[0] - 1].title).toLocaleUpperCase(getLocale())}`}
        </span>
        <h3>
          {entry.title ||
            (entry.fake
              ? tr("An honest attempt.")
              : tr("Another one for the books."))}
        </h3>
        <div className="entry-person">
          <Avatar
            name={person.display_name}
            color={person.avatar_color}
            size="tiny"
          />
          {person.display_name}
        </div>
        <p>
          {displayDate(entry.occurred_at, entry.timezone, {
            dateStyle: "long",
            timeStyle: "short",
          })}
          <br />
          <small>
            {entry.timezone} · {entry.occurred_at}
          </small>
        </p>
        {!entry.fake && (
          <div className="detail-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={22}
                className={entry.rating >= n ? "filled" : ""}
              />
            ))}
            <span>{entry.rating}/5</span>
          </div>
        )}
        <div className="entry-badges">
          {entry.perfect && (
            <span className="perfect-badge">{tr("✨ Perfect poop")}</span>
          )}
          {entry.tryhard && (
            <span className="tryhard-badge">
              <Flame size={12} />
              {tr("Tryhard")}
            </span>
          )}
          {entry.blood && (
            <span className="blood-badge">{tr("Blood noted")}</span>
          )}
          {entry.terrible_smell && (
            <span className="smell-badge">{tr("Terrible smell")}</span>
          )}
          {entry.visibility === "private" && (
            <span>
              <LockKeyhole size={12} />
              {tr("Only you")}
            </span>
          )}
        </div>
        {entry.comment && <blockquote>{entry.comment}</blockquote>}
        {own && entry.location && (
          <p className="detail-location">
            <MapPin size={16} />
            {entry.location}
            <LockKeyhole size={12} />
          </p>
        )}
        {entry.photo_path &&
          (photo ? (
            <img className="detail-photo" src={photo} alt={tr("Entry photo")} />
          ) : (
            <button className="secondary-button" onClick={showPhoto}>
              <ImageIcon size={16} />
              {tr("View photo")}
            </button>
          ))}
        {error && (
          <p className="form-error" role="alert">
            {tr(error)}
          </p>
        )}
        {own && (
          <div className="detail-actions">
            <button className="secondary-button" onClick={onEdit}>
              <Pencil size={15} />
              {tr("Edit entry")}
            </button>
            {confirm ? (
              <button
                className="danger-button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete();
                    onClose();
                  } catch (e) {
                    setError((e as Error).message);
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? tr("Deleting…") : tr("Confirm delete")}
              </button>
            ) : (
              <button
                className="text-button danger-text"
                onClick={() => setConfirm(true)}
              >
                <Trash2 size={14} />
                {tr("Delete")}
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
