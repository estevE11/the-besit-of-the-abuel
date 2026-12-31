import {
  t as tr,
  tx,
  getLocale,
  formatNumber,
  getLanguage,
} from "../lib/language";
import { useEffect, useState } from "react";
import {
  Bell,
  Download,
  ShieldCheck,
  Globe2,
  Smartphone,
  LoaderCircle,
  RefreshCw,
  LogOut,
  LockKeyhole,
  Check,
} from "lucide-react";
import { Toggle } from "./LogForm";
import { Avatar } from "./Art";
import { api, supabase } from "../lib/supabase";
import { enablePush } from "../lib/notifications";
import { clearQueue } from "../lib/offline";
import { browserZone, zoneSchema } from "../lib/model";
import { syncProfileForm, type ProfileFormState } from "../lib/syncHelpers";
import type { AppData } from "../lib/useData";
import LanguageSelect from "./LanguageSelect";
import { entryPushCopy } from "../lib/push-copy";
import { APP_NAME } from "../lib/brand";

export type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export default function Settings({
  data,
  notify,
  authenticate,
  install,
  installEvent,
}: {
  data: AppData;
  notify: (m: string) => void;
  authenticate: () => void;
  install: () => void;
  installEvent: InstallEvent | null;
}) {
  const [form, setForm] = useState<ProfileFormState>(() => ({
    profileId: data.profile.id,
    name: data.profile.display_name,
    zone: data.profile.timezone,
    nameDirty: false,
    zoneDirty: false,
  }));
  const [devicePush, setDevicePush] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteWord, setDeleteWord] = useState("");

  useEffect(() => {
    setForm((current) => syncProfileForm(current, data.profile));
  }, [data.profile.id, data.profile.display_name, data.profile.timezone]);

  useEffect(() => {
    if (
      data.demo ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setDevicePush(false);
      return;
    }
    let active = true;
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => {
        if (active) setDevicePush(Boolean(subscription));
      })
      .catch(() => {
        if (active) setDevicePush(false);
      });
    return () => {
      active = false;
    };
  }, [data.demo, data.profile.id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const tz = zoneSchema.parse(form.zone);
      const trimmedName = form.name.trim();
      await data.updateProfile({ display_name: trimmedName, timezone: tz });
      setForm({
        profileId: data.profile.id,
        name: trimmedName,
        zone: tz,
        nameDirty: false,
        zoneDirty: false,
      });
      setSaved(true);
      notify(tr("Your preferences are saved."));
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function togglePush(value: boolean) {
    if (data.demo) {
      authenticate();
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (value) {
        await enablePush(data);
        setDevicePush(true);
        notify(tr("You’re in the loop. Notifications enabled."));
      } else {
        const registration =
          "serviceWorker" in navigator
            ? await navigator.serviceWorker.getRegistration()
            : undefined;
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          const result = await api<{ ok: boolean; remaining?: number }>(
            "push",
            { endpoint: subscription.endpoint },
            "DELETE",
          );
          await subscription.unsubscribe();
          setDevicePush(false);
          if ((result.remaining ?? 0) === 0) {
            await data.updateProfile({ push_enabled: false });
            notify(tr("Notifications turned off."));
          } else {
            notify(
              tr(
                "Notifications turned off on this device. Other devices remain enabled.",
              ),
            );
          }
        } else {
          await data.updateProfile({ push_enabled: false });
          setDevicePush(false);
          notify(tr("Notifications turned off."));
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function toggleFakes(value: boolean) {
    setError("");
    setBusy(true);
    try {
      await data.updateProfile({ push_fake_enabled: value });
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function exportData() {
    const own = data.entries.filter((e) => e.user_id === data.profile.id);
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            profile: data.profile,
            entries: own,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${APP_NAME} - export.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(tr("Your history, yours to keep."));
  }
  const zones = Array.from(
    new Set([
      form.zone,
      browserZone(),
      "Europe/Madrid",
      "America/Chicago",
      "UTC",
      ...(Intl.supportedValuesOf?.("timeZone") || []),
    ]),
  );
  return (
    <div className="settings-view">
      <section className="content-card language-settings">
        <LanguageSelect />
        <p>
          {tr(
            "Remembered on this device. Your entries stay exactly as you wrote them.",
          )}
        </p>
      </section>
      <div className="view-title">
        <div>
          <span className="eyebrow">{tr("YOUR LITTLE CORNER")}</span>
          <h1>
            {tr("Make yourself comfortable")}
            <span>.</span>
          </h1>
          <p>{tr("A few things to make this feel like you.")}</p>
        </div>
      </div>
      <div className="settings-grid">
        <form className="content-card profile-settings" onSubmit={save}>
          <div className="settings-card-heading">
            <Avatar
              name={form.name || tr("You")}
              color={data.profile.avatar_color}
              size="large"
            />
            <div>
              <h3>{data.profile.display_name}</h3>
              <p>
                {data.demo
                  ? tr("Exploring the demo")
                  : data.session?.user.email}
              </p>
            </div>
          </div>
          <label>
            {tr("What should we call you?")}
            <input
              value={form.name}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  name: e.target.value,
                  nameDirty: true,
                }))
              }
              required
              minLength={1}
              maxLength={40}
            />
          </label>
          <label>
            {tr("Your stats timezone")}
            <select
              value={form.zone}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  zone: e.target.value,
                  zoneDirty: true,
                }))
              }
            >
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <p className="muted small-text">
            <Globe2 size={13} />
            {tr(
              "Stats and streaks use this timezone. Each entry also remembers the timezone where it was logged.",
            )}
          </p>
          <button className="primary-button" disabled={busy}>
            {saved ? (
              <>
                <Check size={16} />
                {tr("Saved")}
              </>
            ) : busy ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <>
                {tr("Save preferences")}
                <Check size={16} />
              </>
            )}
          </button>
        </form>
        <div className="settings-right">
          <section className="content-card notification-settings">
            <span className="setting-icon">
              <Bell size={21} />
            </span>
            <h3>{tr("Stay in the poop loop.")}</h3>
            <p>
              {tr(
                "Personalized updates with your friend’s name, poop name and highlights, including perfects or blood. A camera means a photo is attached; photos and exact locations are never included.",
              )}
            </p>
            <div className="setting-toggle">
              <strong>{tr("Friend notifications")}</strong>
              <Toggle
                label={tr("Enable friend notifications")}
                checked={data.profile.push_enabled}
                onChange={togglePush}
                disabled={busy}
              />
            </div>
            <div className="setting-toggle">
              <strong>{tr("False-alarm notifications")}</strong>
              <Toggle
                label={tr("Include fake notifications")}
                checked={!!data.profile.push_fake_enabled}
                onChange={toggleFakes}
                disabled={busy}
              />
            </div>
            <small>
              {tr(
                "Off by default. Enable to hear about your friends’ unsuccessful attempts too. Friend notifications and individual mute settings still apply.",
              )}
            </small>
            <details className="notification-examples">
              <summary>{tr("Preview examples")}</summary>
              {[
                {
                  id: "sample-perfect",
                  name: "Andrew",
                  perfect: true,
                  hasPhoto: true,
                },
                { id: "sample-name", name: "Andrew", title: "Alberto" },
                { id: "sample-place", name: "Andrew", unusualPlace: true },
              ].map((example) => {
                const copy = entryPushCopy(getLanguage(), example);
                return (
                  <div key={example.id}>
                    <strong>{copy.title}</strong>
                    <p>{copy.body}</p>
                  </div>
                );
              })}
            </details>
            <small>
              {tr(
                "On iPhone: Share → Add to Home Screen, then open the installed app and turn this on. Each device needs permission.",
              )}
            </small>
            {data.profile.push_enabled && devicePush === true && (
              <small>{tr("Active on this device.")}</small>
            )}
            {data.profile.push_enabled && devicePush === false && (
              <>
                <small>
                  {tr("Off on this device. Other devices remain enabled.")}
                </small>
                <button
                  className="text-button"
                  onClick={() => togglePush(true)}
                  disabled={busy}
                >
                  <RefreshCw size={13} />
                  {tr("Enable on this device too")}
                </button>
              </>
            )}
          </section>
          <section className="content-card install-settings">
            <Smartphone size={24} />
            <div>
              <h3>{tr("A place on your Home Screen.")}</h3>
              <p>{tr("One tap to log. Works offline too.")}</p>
            </div>
            <button className="secondary-button" onClick={install}>
              {installEvent ? tr("Install app") : tr("How to install")}
            </button>
          </section>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {tr(error)}
        </p>
      )}
      <section className="content-card data-settings">
        <div className="settings-section-heading">
          <ShieldCheck size={21} />
          <div>
            <h3>{tr("Your business is your business.")}</h3>
            <p>
              {tr("No public profiles. Private pictures. You’re in control.")}
            </p>
          </div>
        </div>
        <div className="data-setting-row">
          <div>
            <strong>{tr("Take your history with you")}</strong>
            <p>
              {tr(
                "Download your profile and all your entries as JSON. Private photos remain in storage.",
              )}
            </p>
          </div>
          <button className="secondary-button" onClick={exportData}>
            <Download size={15} />
            {tr("Export my data")}
          </button>
        </div>
        {data.pending > 0 && (
          <div className="data-setting-row">
            <div>
              <strong>
                {tx(
                  data.pending === 1
                    ? "{0} offline entry waiting to sync."
                    : "{0} offline entries waiting to sync.",
                  [data.pending],
                )}
              </strong>
              <p>{tr("Saved on this device, ready to sync when connected.")}</p>
            </div>
            <button
              className="secondary-button"
              onClick={data.syncPending}
              disabled={!data.online}
            >
              <RefreshCw size={15} />
              {tr("Sync now")}
            </button>
          </div>
        )}
        <div className="data-setting-row">
          <div>
            <strong>{tr("Privacy, in plain language")}</strong>
            <p>
              {tr(
                "Shared entries and new map pins are visible to accepted friends. Photos and older locations stay private. Your selected timezone determines daily stats. Drafts queued offline stay on this device until synced or signed out.",
              )}
            </p>
          </div>
          <LockKeyhole size={20} />
        </div>
        {!data.demo && (
          <>
            <div className="data-setting-row">
              <div>
                <strong>{tr("Until next time")}</strong>
                <p>
                  {tr(
                    "Signing out removes any unsynced offline logs on this device.",
                  )}
                </p>
              </div>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => data.signOut().catch((e) => setError(e.message))}
              >
                <LogOut size={15} />
                {tr("Sign out")}
              </button>
            </div>
            <div className="data-setting-row">
              <div>
                <strong className="danger-text">
                  {tr("Delete your account")}
                </strong>
                <p>
                  {tr(
                    "Permanently remove your account, entries, photos, and friendships.",
                  )}
                </p>
              </div>
              <button
                className="text-button danger-text"
                onClick={() => setDeleteConfirm(!deleteConfirm)}
              >
                {tr("Delete account")}
              </button>
            </div>
            {deleteConfirm && (
              <form
                className="delete-account-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  try {
                    await api("account", {}, "DELETE");
                    await clearQueue(data.profile.id);
                    await supabase!.auth.signOut({ scope: "local" });
                    notify(tr("Your account and data have been deleted."));
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  {tr("Type DELETE to permanently delete your account")}
                  <input
                    value={deleteWord}
                    onChange={(e) => setDeleteWord(e.target.value)}
                    autoComplete="off"
                    required
                    pattern="DELETE"
                  />
                </label>
                <button
                  className="danger-button"
                  disabled={busy || deleteWord !== "DELETE"}
                >
                  {tr("Permanently delete account")}
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
