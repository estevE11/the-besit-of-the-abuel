import { APP_NAME } from "./lib/brand";
import { t as tr, tx, getLocale, formatNumber } from "./lib/language";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import {
  Plus,
  Rss,
  ChartNoAxesCombined,
  Sparkles,
  Users,
  Settings as SettingsIcon,
  Bell,
  ArrowUpRight,
  ChevronRight,
  Menu,
  X,
  LockKeyhole,
  Download,
  Check,
  WifiOff,
  LoaderCircle,
  Info,
} from "lucide-react";
import { Logo, Avatar } from "./components/Art";
import LogForm from "./components/LogForm";
import Modal from "./components/Modal";
const Auth = lazy(() => import("./components/Auth"));
import { Feed, EntryDetails } from "./components/Activity";
const StatsView = lazy(() =>
  import("./components/StatsPages").then((m) => ({ default: m.StatsView })),
);
const Wrapped = lazy(() =>
  import("./components/StatsPages").then((m) => ({ default: m.Wrapped })),
);
const Circle = lazy(() => import("./components/Circle"));
import type { InstallEvent } from "./components/Settings";
import { enablePush } from "./lib/notifications";
const Settings = lazy(() =>
  import("./components/Settings").then((m) => ({ default: m.default })),
);
import { useData } from "./lib/useData";
import { supabase, api } from "./lib/supabase";
import { useLanguage } from "./lib/useLanguage";
import LanguageSelect from "./components/LanguageSelect";
import { displayDate, type Page, type Entry } from "./lib/model";

const navigation: {
  id: Page;
  label: string;
  icon: typeof Plus;
  sub?: string;
}[] = [
  { id: "feed", label: "Feed", icon: Rss },
  { id: "log", label: "Log a shit", icon: Plus },
  { id: "stats", label: "Stats", icon: ChartNoAxesCombined },
  { id: "circle", label: "Your circle", icon: Users },
  { id: "wrapped", label: "Year in review", icon: Sparkles, sub: "NEW" },
];
const pageNames: Record<Page, string> = {
  log: "Your daily ritual",
  feed: "Feed",
  stats: "A little perspective",
  wrapped: "Year in review",
  circle: "Your inner circle",
  settings: "Your preferences",
};
export default function App() {
  const { language } = useLanguage();
  const [page, setPage] = useState<Page>(() => {
    if (new URLSearchParams(location.search).has("entry")) return "feed";
    const p = new URLSearchParams(location.search).get("page") as Page;
    return p &&
      ["log", "feed", "stats", "wrapped", "circle", "settings"].includes(p)
      ? p
      : "feed";
  });
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = useCallback((message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  }, []);
  const data = useData(notify);
  useEffect(() => {
    if (
      !data.session ||
      !data.profile.push_enabled ||
      !data.online ||
      !("serviceWorker" in navigator)
    )
      return;
    let active = true;
    navigator.serviceWorker
      .getRegistration()
      .then(async (registration) => {
        const subscription = await registration?.pushManager?.getSubscription();
        if (subscription && active)
          await api("push", { ...subscription.toJSON(), language });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [language, data.session?.user.id, data.profile.push_enabled, data.online]);
  const [auth, setAuth] = useState(false);
  const [menu, setMenu] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  const [activeEntry, setActiveEntry] = useState<Entry | null>(null);
  const [draftPhotos, setDraftPhotos] = useState<Record<string, Blob>>({});
  const prevProfileId = useRef(data.profile.id);
  useEffect(() => {
    if (prevProfileId.current !== data.profile.id) {
      setDraftPhotos({});
      prevProfileId.current = data.profile.id;
    }
  }, [data.profile.id]);
  const updateDraftPhoto = useCallback(
    (profileId: string, blob?: Blob) => {
      setDraftPhotos((current) => {
        if (!blob) {
          if (!(profileId in current)) return current;
          const next = { ...current };
          delete next[profileId];
          return next;
        }
        return { ...current, [profileId]: blob };
      });
    },
    [],
  );
  const [linkedEntryId, setLinkedEntryId] = useState(
    new URLSearchParams(location.search).get("entry"),
  );
  const [entryLinkState, setEntryLinkState] = useState<
    "loading" | "signin" | "missing" | "offline" | "error" | null
  >(linkedEntryId ? "loading" : null);
  const [retryingEntry, setRetryingEntry] = useState(false);
  function closeEntry() {
    setActiveEntry(null);
    setLinkedEntryId(null);
    setEntryLinkState(null);
    const url = new URL(location.href);
    url.searchParams.delete("entry");
    history.replaceState(null, "", url);
  }
  useEffect(() => {
    if (!linkedEntryId) return;
    if (
      !data.authReady ||
      data.loading ||
      retryingEntry ||
      (data.session && data.profile.id !== data.session.user.id)
    ) {
      setEntryLinkState("loading");
      return;
    }
    if (supabase && !data.session) {
      setActiveEntry(null);
      setEntryLinkState("signin");
      return;
    }
    const found = data.entries.find((entry) => entry.id === linkedEntryId);
    setActiveEntry(found || null);
    setEntryLinkState(
      found
        ? null
        : !data.online
          ? "offline"
          : data.loadError
            ? "error"
            : "missing",
    );
  }, [
    linkedEntryId,
    data.authReady,
    data.loading,
    data.session?.user.id,
    data.profile.id,
    data.entries,
    data.loadError,
    data.online,
    retryingEntry,
  ]);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [notificationInfo, setNotificationInfo] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState("");
  const [invite] = useState(
    new URLSearchParams(location.search).get("invite") || "",
  );
  const inviteHandled = useRef(false);
  const [inviteDialog, setInviteDialog] = useState(!!invite);
  const [resetPassword, setResetPassword] = useState(
    new URLSearchParams(location.search).has("reset"),
  );
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  function navigate(next: Page) {
    closeEntry();
    setPage(next);
    setMenu(false);
    const url = new URL(location.href);
    url.searchParams.set("page", next);
    url.searchParams.delete("invite");
    history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    const handle = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", handle);
    const installed = () => {
      setInstallEvent(null);
      notify(tr("A place on your Home Screen. Welcome home."));
    };
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handle);
      window.removeEventListener("appinstalled", installed);
      clearTimeout(toastTimer.current);
    };
  }, [notify]);
  useEffect(() => {
    if (!data.session) {
      inviteHandled.current = false;
      return;
    }
    if (invite && !inviteHandled.current && !data.loading) {
      inviteHandled.current = true;
      setInviteDialog(true);
    }
  }, [data.session, invite, data.loading]);
  async function install() {
    if (installEvent) {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") setInstallEvent(null);
    } else setInstallHelp(true);
  }
  async function enableNotifications() {
    if (data.demo) {
      setNotificationInfo(false);
      setAuth(true);
      return;
    }
    setPushBusy(true);
    setPushError("");
    try {
      await enablePush(data);
      setNotificationInfo(false);
      notify(tr("You’re in the poop loop. Notifications enabled."));
    } catch (e) {
      setPushError((e as Error).message);
    } finally {
      setPushBusy(false);
    }
  }
  const currentPerson = activeEntry
    ? [data.profile, ...data.friends].find((p) => p.id === activeEntry.user_id)
    : null;
  return (
    <div className={`app-shell ${menu ? "menu-open" : ""}`}>
      {menu && (
        <button
          className="sidebar-backdrop"
          onClick={() => setMenu(false)}
          aria-label={tr("Close navigation")}
        />
      )}
      <aside className="sidebar">
        <a
          href="/"
          className="logo-link"
          onClick={(e) => {
            e.preventDefault();
            navigate("feed");
          }}
        >
          <Logo />
        </a>
        <span className="sidebar-tagline">
          {tr("good shit. good company.")}
        </span>
        <div className="sidebar-group-label">{tr("YOUR LITTLE ROUTINE")}</div>
        <nav className="main-nav" aria-label={tr("Main navigation")}>
          {navigation.map((item) => (
            <button
              key={item.id}
              data-page={item.id}
              className={page === item.id ? "active" : ""}
              onClick={() => navigate(item.id)}
              aria-current={page === item.id ? "page" : undefined}
            >
              <item.icon size={19} />
              <span>{tr(item.label)}</span>
              {item.id === "circle" && (
                <small className="nav-count">{data.friends.length}</small>
              )}
              {item.sub && <small className="nav-new">{tr(item.sub)}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-install">
            <span className="mini-sparkle">✳</span>
            <strong>{tr("A little more regular.")}</strong>
            <p>
              {tr("Keep us close.")}
              <br />
              {tx("Add {0} to your phone.", [APP_NAME])}
            </p>
            <button className="text-button" onClick={install}>
              {tr("Get the app")}
              <ArrowUpRight size={14} />
            </button>
          </div>
          <button
            className={`settings-nav ${page === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <SettingsIcon size={18} />
            {tr("Settings")}
          </button>
          <button
            className="profile-button"
            onClick={() => (data.demo ? setAuth(true) : navigate("settings"))}
          >
            <Avatar
              name={data.profile.display_name}
              color={data.profile.avatar_color}
            />
            <span>
              <strong>
                {data.demo ? tr("Hey, you.") : data.profile.display_name}
              </strong>
              <small>
                {data.demo
                  ? tr("Make yourself at home")
                  : tr("Proudly a regular")}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
        <button
          className="mobile-close icon-button"
          aria-label={tr("Close navigation")}
          onClick={() => setMenu(false)}
        >
          <X />
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              aria-label={tr("Open navigation")}
              onClick={() => setMenu(true)}
            >
              <Menu size={21} />
            </button>
            <span className="topbar-home">{APP_NAME}</span>
            <ChevronRight size={12} />
            <span className="breadcrumb-page">{tr(pageNames[page])}</span>
          </div>
          <div className="topbar-actions">
            <LanguageSelect compact />
            {data.demo && (
              <button className="demo-badge" onClick={() => setAuth(true)}>
                <span className="status-dot" />
                {tr("Demo mode")}
                <span>·</span>
                <strong>
                  {tr("Make it yours")}
                  <ArrowUpRight size={12} />
                </strong>
              </button>
            )}
            <span className="topbar-date">
              {displayDate(new Date().toISOString(), data.profile.timezone, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </span>
            <button
              className={`notification-button ${data.profile.push_enabled ? "enabled" : ""}`}
              aria-label={tr("Notification settings")}
              onClick={() => setNotificationInfo(true)}
            >
              <Bell size={18} />
              {data.profile.push_enabled && <span />}
            </button>
            <button
              className="topbar-avatar"
              aria-label={
                data.demo ? tr("Create an account") : tr("Your profile")
              }
              onClick={() => (data.demo ? setAuth(true) : navigate("settings"))}
            >
              <Avatar
                name={data.profile.display_name}
                color={data.profile.avatar_color}
                size="small"
              />
            </button>
          </div>
        </header>
        {(!data.online || data.pending > 0) && (
          <div className="connection-banner">
            <WifiOff size={14} />
            {!data.online
              ? tr("You’re offline. New logs will be saved on this device.")
              : tx(
                  data.pending === 1
                    ? "{0} offline entry waiting to sync."
                    : "{0} offline entries waiting to sync.",
                  [data.pending],
                )}
            {data.online && (
              <button className="inline-link" onClick={data.syncPending}>
                {tr("Sync now")}
              </button>
            )}
          </div>
        )}
        <main className="main-content" id="main" data-page={page}>
          {data.loadError && (
            <div className="load-error" role="alert">
              <Info size={18} />
              <span>{tr(data.loadError)}</span>
              <button className="text-button" onClick={data.refresh}>
                {tr("Try again")}
              </button>
            </div>
          )}
          {data.loading ? (
            <div className="loading-screen">
              <LoaderCircle className="spin" size={28} />
              <p>{tr("Getting your little corner ready…")}</p>
            </div>
          ) : (
            <>
              {page === "log" && (
                <div className="log-view">
                  <LogForm
                    key={data.profile.id}
                    save={data.save}
                    draftKeyId={data.profile.id}
                    draftPhoto={draftPhotos[data.profile.id]}
                    onDraftPhotoChange={(blob) =>
                      updateDraftPhoto(data.profile.id, blob)
                    }
                  />
                </div>
              )}
              <Suspense
                fallback={
                  <div className="loading-screen">
                    <LoaderCircle className="spin" size={24} />
                  </div>
                }
              >
                {page === "feed" && (
                  <Feed
                    data={data}
                    openEntry={setActiveEntry}
                    onEdit={setEditing}
                  />
                )}
                {page === "stats" && <StatsView data={data} />}
                {page === "wrapped" && <Wrapped data={data} notify={notify} />}
                {page === "circle" && (
                  <Circle
                    data={data}
                    notify={notify}
                    authenticate={() => setAuth(true)}
                    navigate={navigate}
                  />
                )}
                {page === "settings" && (
                  <Settings
                    data={data}
                    notify={notify}
                    authenticate={() => setAuth(true)}
                    install={install}
                    installEvent={installEvent}
                  />
                )}
              </Suspense>
            </>
          )}
          {page !== "log" && (
            <footer className="site-footer">
              <span>{APP_NAME}</span>
              <span>
                {tr("Made for your inner circle. And your inner workings.")}
              </span>
              <span>{tr("Take your time. ♡")}</span>
            </footer>
          )}
        </main>
      </div>
      <nav className="mobile-nav" aria-label={tr("Mobile navigation")}>
        {navigation
          .filter((i) => i.id === "feed" || i.id === "log" || i.id === "stats")
          .map((item) => (
            <button
              key={item.id}
              data-page={item.id}
              className={`${item.id === "log" ? "mobile-log-button " : ""}${page === item.id ? "active" : ""}`}
              onClick={() => navigate(item.id)}
              aria-label={tr(item.label)}
              aria-current={page === item.id ? "page" : undefined}
            >
              <item.icon size={item.id === "log" ? 34 : 20} aria-hidden="true" />
              {item.id !== "log" && <span>{tr(item.label)}</span>}
            </button>
          ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {tr(toast)}
          <button
            className="icon-button"
            aria-label={tr("Dismiss message")}
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <Suspense fallback={null}>
        {auth && (
          <Auth
            onClose={() => setAuth(false)}
            notify={notify}
            invite={invite}
            initialMode={linkedEntryId ? "signin" : "signup"}
          />
        )}
      </Suspense>
      {linkedEntryId && entryLinkState && !auth && (
        <Modal
          title={tr(
            entryLinkState === "loading"
              ? "Opening log…"
              : entryLinkState === "signin"
                ? "Sign in to view this log"
                : "Log unavailable",
          )}
          onClose={closeEntry}
        >
          {entryLinkState === "loading" ? (
            <p role="status">
              <LoaderCircle className="spin" size={20} />{" "}
              {tr("Loading this log’s details…")}
            </p>
          ) : (
            <>
              <p>
                {tr(
                  entryLinkState === "signin"
                    ? "Sign in with the account that received this notification. We’ll open the log after you sign in."
                    : entryLinkState === "offline"
                      ? "Connect to the internet to open this log."
                      : entryLinkState === "error"
                        ? "Could not load this log. Please try again."
                        : "This log was deleted or is no longer shared with you.",
                )}
              </p>
              {entryLinkState === "signin" ? (
                <button
                  className="primary-button"
                  onClick={() => setAuth(true)}
                >
                  {tr("Sign in")}
                </button>
              ) : (
                entryLinkState !== "missing" && (
                  <button
                    className="primary-button"
                    onClick={async () => {
                      setRetryingEntry(true);
                      try {
                        await data.refresh();
                      } finally {
                        setRetryingEntry(false);
                      }
                    }}
                  >
                    {tr("Try again")}
                  </button>
                )
              )}
            </>
          )}
        </Modal>
      )}
      {activeEntry && currentPerson && (
        <EntryDetails
          key={activeEntry.id}
          entry={activeEntry}
          person={currentPerson}
          own={activeEntry.user_id === data.profile.id}
          onClose={closeEntry}
          onEdit={() => {
            setEditing(activeEntry);
            closeEntry();
          }}
          onDelete={() => data.remove(activeEntry)}
        />
      )}
      {editing && (
        <Modal
          title={tr("A little revision")}
          onClose={() => setEditing(null)}
          wide
        >
          <LogForm
            key={editing.id}
            entry={editing}
            save={data.save}
            onDone={() => setEditing(null)}
          />
        </Modal>
      )}
      {installHelp && (
        <Modal
          title={tr("Make it a daily thing.")}
          onClose={() => setInstallHelp(false)}
        >
          <div className="install-help">
            <span className="install-help-icon">
              <Download size={30} />
            </span>
            <h3>{tr("One tap from your throne.")}</h3>
            <p>
              <strong>{tr("iPhone or iPad")}</strong>
              <br />
              {tr(
                "Open this site in Safari. Tap Share, then “Add to Home Screen”. Open the installed app to enable notifications.",
              )}
            </p>
            <p>
              <strong>Android</strong>
              <br />
              {tr(
                "In Chrome, tap the three-dot menu, then “Install app” or “Add to Home screen”.",
              )}
            </p>
            <p>
              <strong>{tr("Desktop")}</strong>
              <br />
              {tr(
                "Look for the install icon in your browser’s address bar, or use its app menu.",
              )}
            </p>
            <small>
              {tr(
                "The app can open offline. New logs wait on your device and sync when you’re connected.",
              )}
            </small>
          </div>
        </Modal>
      )}
      {notificationInfo && (
        <Modal
          title={tr("Stay in the poop loop.")}
          onClose={() => setNotificationInfo(false)}
        >
          <div className="notification-modal">
            <div className="notification-illustration">
              <Bell size={40} />
              <span>✳</span>
            </div>
            <h3>{tr("A friend went. Now you know.")}</h3>
            <p>
              {tr(
                "Get a discreet push when someone in your circle logs a dump. Choose which friends to hear from in Your circle.",
              )}
            </p>
            <div className="notification-example">
              <Logo small />
              <div>
                <strong>{APP_NAME}</strong>
                <span>{tr("Someone in your circle just logged a dump.")}</span>
              </div>
              <small>{tr("now")}</small>
            </div>
            <p className="small-text muted">
              {tr(
                "On iPhone, install to your Home Screen first. Then open the app and enable notifications here.",
              )}
            </p>
            {pushError && (
              <p className="form-error" role="alert">
                {tr(pushError)}
              </p>
            )}
            <button
              className="primary-button"
              onClick={enableNotifications}
              disabled={pushBusy}
            >
              {pushBusy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <>
                  <Bell size={16} />
                  {data.demo
                    ? tr("Create an account to enable")
                    : data.profile.push_enabled
                      ? tr("Enable on this device")
                      : tr("Keep me in the loop")}
                  <ArrowUpRight size={16} />
                </>
              )}
            </button>
            <button
              className="text-button"
              onClick={() => {
                setNotificationInfo(false);
                navigate("settings");
              }}
            >
              {tr("Manage notification preferences")}
            </button>
          </div>
        </Modal>
      )}
      {inviteDialog && !auth && (
        <Modal
          title={tr("You’ve been invited to the circle.")}
          onClose={() => setInviteDialog(false)}
        >
          <div className="invite-modal">
            <Users size={40} />
            <h3>{tr("Good company, questionable updates.")}</h3>
            <p>
              {tr(
                "Accept this invite to share logs, stats and new map pins with your friend. Photos stay private.",
              )}
            </p>
            <button
              className="primary-button"
              onClick={async () => {
                if (data.demo) {
                  setAuth(true);
                  return;
                }
                try {
                  await data.join(invite);
                  setInviteDialog(false);
                  navigate("circle");
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              {data.demo ? tr("Sign in to accept") : tr("Accept invitation")}
              <ArrowUpRight size={17} />
            </button>
          </div>
        </Modal>
      )}
      {resetPassword && data.session && (
        <Modal
          title={tr("A fresh start.")}
          onClose={() => setResetPassword(false)}
        >
          <form
            className="auth-form reset-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const { error } = await supabase!.auth.updateUser({
                password: newPassword,
              });
              if (error) setResetError(error.message);
              else {
                setResetPassword(false);
                const url = new URL(location.href);
                url.searchParams.delete("reset");
                history.replaceState(null, "", url);
                notify(tr("Password updated."));
              }
            }}
          >
            <label>
              {tr("Your new password")}
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            {resetError && (
              <p className="form-error" role="alert">
                {tr(resetError)}
              </p>
            )}
            <button className="primary-button">
              {tr("Save new password")}
              <Check size={16} />
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
