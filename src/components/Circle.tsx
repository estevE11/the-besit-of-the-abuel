import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { useState } from "react";
import {
  Copy,
  Check,
  UserPlus,
  Bell,
  Globe2,
  ArrowUpRight,
  Users,
  RotateCcw,
  UserMinus,
  LockKeyhole,
} from "lucide-react";
import { Avatar } from "./Art";
import { Toggle } from "./LogForm";
import { statsFor, type Page } from "../lib/model";
import { supabase } from "../lib/supabase";
import type { AppData } from "../lib/useData";
export default function Circle({
  data,
  notify,
  authenticate,
  navigate,
}: {
  data: AppData;
  notify: (m: string) => void;
  authenticate: () => void;
  navigate: (p: Page) => void;
}) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState("");
  const inviteUrl = `${window.location.origin}/?invite=${data.inviteCode}`;
  async function copy() {
    if (data.demo) {
      authenticate();
      return;
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(
        tr("Couldn’t copy automatically. Select and copy the link below."),
      );
    }
  }
  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (data.demo) {
      authenticate();
      return;
    }
    setBusy(true);
    setError("");
    try {
      let value = code.trim();
      if (value.includes("://"))
        value = new URL(value).searchParams.get("invite") || "";
      await data.join(value);
      setCode("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function rotate() {
    if (data.demo) {
      authenticate();
      return;
    }
    const { error } = await supabase!
      .from("invites")
      .update({ code: crypto.randomUUID().replaceAll("-", "") })
      .eq("user_id", data.profile.id);
    if (error) setError(error.message);
    else {
      await data.refresh();
      notify(tr("Invite refreshed. Your old link no longer works."));
    }
  }
  return (
    <div className="circle-view">
      <div className="view-title">
        <div>
          <span className="eyebrow">{tr("A VERY INNER CIRCLE")}</span>
          <h1>
            {tr("Your kind of regulars")}
            <span>.</span>
          </h1>
          <p>{tr("Life’s little movements are better with friends.")}</p>
        </div>
        <span className="pill">
          <Users size={14} />
          {data.friends.length}
          {tr(" friends")}
        </span>
      </div>
      <section className="invite-card">
        <div>
          <span className="invite-icon">
            <UserPlus size={24} />
          </span>
          <h2>{tr("Make room for one more.")}</h2>
          <p>
            {tr("No searching. No strangers. Just share your invite link")}
            <br className="desktop-break" />
            {tr(" with someone you’d trust with this information.")}
          </p>
        </div>
        <div className="invite-actions">
          <button className="primary-button" onClick={copy}>
            {copied ? <Check size={17} /> : <Copy size={17} />}{" "}
            {copied ? tr("Link copied") : tr("Copy invite link")}
            <ArrowUpRight size={16} />
          </button>
          {!data.demo && (
            <>
              <input
                aria-label={tr("Your private invite link")}
                readOnly
                value={inviteUrl}
              />
              <button className="text-button" onClick={rotate}>
                <RotateCcw size={12} />
                {tr("Replace this invite link")}
              </button>
            </>
          )}
        </div>
      </section>
      <form className="join-card" onSubmit={join}>
        <div>
          <strong>{tr("Got an invite?")}</strong>
          <span>{tr("Paste a friend’s link or invite code.")}</span>
        </div>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          placeholder={tr("Invite link or code")}
          aria-label={tr("Friend invite link or code")}
        />
        <button className="secondary-button" disabled={busy}>
          {busy ? tr("Joining…") : tr("Join their circle")}
          <ArrowUpRight size={15} />
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {tr(error)}
        </p>
      )}
      <div className="circle-heading">
        <h2>{tr("The people who give a shit.")}</h2>
        <span className="muted">{tr("A private little club.")}</span>
      </div>
      <div className="friend-grid">
        {data.friends.map((friend) => {
          const stats = statsFor(
            data.entries.filter((e) => e.user_id === friend.id),
            friend.timezone,
          );
          return (
            <article className="friend-card" key={friend.id}>
              <div className="friend-card-top">
                <Avatar
                  name={friend.display_name}
                  color={friend.avatar_color}
                  size="large"
                />
                <button
                  className="icon-button"
                  aria-label={tx("Remove {0}", [friend.display_name])}
                  onClick={() =>
                    setRemove(remove === friend.id ? "" : friend.id)
                  }
                >
                  <UserMinus size={16} />
                </button>
              </div>
              <h3>{friend.display_name}</h3>
              <span className="friend-zone">
                <Globe2 size={12} />
                {friend.timezone.split("/").pop()?.replaceAll("_", " ")}
              </span>
              <div className="friend-stats">
                <div>
                  <strong>{stats.total}</strong>
                  <small>{tr("shared dumps")}</small>
                </div>
                <div>
                  <strong>
                    {formatNumber(stats.average, 1)}
                    <small>/5</small>
                  </strong>
                  <small>{tr("average rating")}</small>
                </div>
              </div>
              <div className="friend-notify">
                <span>
                  <Bell size={14} />
                  {tr("Notify me")}
                </span>
                <Toggle
                  label={tx("Notifications from {0}", [friend.display_name])}
                  checked={friend.notify}
                  onChange={(v) =>
                    data.mute(friend.id, v).catch((e) => setError(e.message))
                  }
                />
              </div>
              {remove === friend.id && (
                <div className="remove-friend">
                  <p>
                    {tr(
                      "You’ll both lose access to each other’s shared entries.",
                    )}
                  </p>
                  <button
                    className="danger-button"
                    onClick={() =>
                      data
                        .removeFriend(friend.id)
                        .catch((e) => setError(e.message))
                    }
                  >
                    {tr("Remove friend")}
                  </button>
                </div>
              )}
            </article>
          );
        })}
        {!data.friends.length && (
          <div className="empty-state">
            <Users size={35} />
            <h3>{tr("Your circle starts with you.")}</h3>
            <p>{tr("Send your invite link to a friend to get started.")}</p>
          </div>
        )}
      </div>
      <div className="circle-note">
        <LockKeyhole size={18} />
        <div>
          <strong>
            {tr("What happens in the circle stays in the circle.")}
          </strong>
          <p>
            {tr(
              "Friends see your shared logs, stats and new map pins. Photos stay private. You can mute any friend, or turn off all notifications in",
            )}{" "}
            <button
              className="inline-link"
              onClick={() => navigate("settings")}
            >
              {tr("Settings")}
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
