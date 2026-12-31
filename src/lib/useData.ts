import { useState, useEffect, useCallback, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, api } from "./supabase";
import { demoProfile, demoFriends, loadDemo } from "./demo";
import {
  normalizeEntry,
  localDate,
  type Entry,
  type EntryInput,
  type Profile,
  type Friend,
} from "./model";
import {
  queue,
  queued,
  dequeue,
  clearQueue,
  type PendingEntry,
} from "./offline";
import { clearDraft, clearDraftPhoto } from "./draft";
import {
  POLL_INTERVAL_MS,
  REALTIME_DEBOUNCE_MS,
  createRefreshCoalescer,
  saveEntryWithCleanup,
  shouldRefreshOnVisibility,
} from "./syncHelpers";

export function useData(notify: (message: string) => void) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [profile, setProfile] = useState<Profile>(demoProfile);
  const [friends, setFriends] = useState<Friend[]>(demoFriends);
  const [entries, setEntries] = useState<Entry[]>(loadDemo);
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [reactions, setReactions] = useState<
    { entry_id: string; user_id: string }[]
  >([]);
  const currentUser = useRef<string | null>(null);
  const syncing = useRef(false);
  const lastRefreshSuccess = useRef(0);
  const refreshImpl = useRef<() => Promise<void>>(async () => {});
  const coalescedRefresh = useRef<(() => Promise<void>) | null>(null);
  if (!coalescedRefresh.current) {
    coalescedRefresh.current = createRefreshCoalescer(() =>
      refreshImpl.current(),
    );
  }
  const demo = !session;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    const on = () => setOnline(true),
      off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const runRefresh = useCallback(async () => {
    if (!session || !supabase) return;
    const userId = session.user.id;
    setLoadError("");
    try {
      const [p, f, invite] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).single(),
        supabase
          .from("friendships")
          .select("notify,friend:profiles!friendships_friend_id_fkey(*)")
          .eq("user_id", userId),
        supabase.from("invites").select("code").eq("user_id", userId).single(),
      ]);
      if (p.error) throw p.error;
      if (f.error) throw f.error;
      if (invite.error) throw invite.error;
      const all: Entry[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("entries")
          .select(
            "*,entry_details(location,latitude,longitude,photo_path,location_shared)",
          )
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(from, from + 999);
        if (error) throw error;
        const ids = (data || []).map((row) => row.id);
        const [mapped, photos] = await Promise.all([
          ids.length
            ? supabase.rpc("get_entry_locations", { entry_ids: ids })
            : { data: [], error: null },
          ids.length
            ? supabase.rpc("get_entry_photos", { entry_ids: ids })
            : { data: [], error: null },
        ]);
        if (mapped.error) throw mapped.error;
        if (photos.error) throw photos.error;
        const photoPaths = new Map<string, string>(
          (photos.data || []).map(
            (photo: { entry_id: string; photo_path: string }) => [
              photo.entry_id,
              photo.photo_path,
            ],
          ),
        );
        const coordinates = new Map(
          (mapped.data || []).map(
            (point: {
              entry_id: string;
              latitude: number;
              longitude: number;
            }) => [point.entry_id, point],
          ),
        );
        for (const row of data || []) {
          const detail = Array.isArray(row.entry_details)
            ? row.entry_details[0]
            : row.entry_details;
          const { entry_details: _, ...entry } = row;
          all.push({
            ...entry,
            location: null,
            latitude: null,
            longitude: null,
            ...detail,
            photo_path: photoPaths.get(row.id) ?? detail?.photo_path ?? null,
            ...(coordinates.get(row.id) as
              { latitude: number; longitude: number } | undefined),
          } as Entry);
        }
        if (!data || data.length < 1000) break;
      }
      const allReactions: { entry_id: string; user_id: string }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("reactions")
          .select("*")
          .order("entry_id")
          .order("user_id")
          .range(from, from + 999);
        if (error) throw error;
        if (data) allReactions.push(...data);
        if (!data || data.length < 1000) break;
      }
      if (currentUser.current !== userId) return;
      setProfile(p.data);
      setFriends(
        (f.data || []).map((r: Record<string, unknown>) => ({
          ...(r.friend as Profile),
          notify: r.notify as boolean,
        })),
      );
      setInviteCode(invite.data.code);
      setEntries(all);
      setReactions(allReactions);
      lastRefreshSuccess.current = Date.now();
    } catch (error) {
      if (currentUser.current === userId)
        setLoadError((error as Error).message || "Could not load your data.");
    }
  }, [session?.user.id]);
  refreshImpl.current = runRefresh;
  const refresh = useCallback(() => coalescedRefresh.current!(), []);

  useEffect(() => {
    currentUser.current = session?.user.id || null;
    lastRefreshSuccess.current = 0;
    if (!session) {
      setProfile(demoProfile);
      setFriends(demoFriends);
      setEntries(loadDemo());
      setPending(0);
      setInviteCode("");
      setLoadError("");
      setReactions([]);
      return;
    }
    setEntries([]);
    setFriends([]);
    setProfile({
      id: session.user.id,
      display_name: session.user.user_metadata.display_name || "You",
      timezone: session.user.user_metadata.timezone || "UTC",
      push_enabled: false,
      avatar_color: "sage",
    });
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [session?.user.id, refresh]);

  useEffect(() => {
    if (!session || !supabase) return;
    let realtimeTimer: number | null = null;
    const channel = supabase
      .channel(`circle-${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entries" },
        () => {
          if (realtimeTimer !== null) window.clearTimeout(realtimeTimer);
          realtimeTimer = window.setTimeout(() => {
            realtimeTimer = null;
            refresh();
          }, REALTIME_DEBOUNCE_MS);
        },
      )
      .subscribe();
    const focus = () => {
      if (
        shouldRefreshOnVisibility(
          document.visibilityState,
          lastRefreshSuccess.current,
          Date.now(),
        )
      )
        refresh();
    };
    document.addEventListener("visibilitychange", focus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) refresh();
    }, POLL_INTERVAL_MS);
    return () => {
      if (realtimeTimer !== null) window.clearTimeout(realtimeTimer);
      supabase!.removeChannel(channel);
      document.removeEventListener("visibilitychange", focus);
      window.clearInterval(interval);
    };
  }, [session, refresh]);

  async function send(input: EntryInput, photo?: Blob) {
    return saveEntryWithCleanup(input, photo, {
      userId: session!.user.id,
      upload: async (path, blob) => {
        const { error } = await supabase!.storage
          .from("entry-photos")
          .upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (error) throw error;
      },
      save: (payload) => api("entries", payload),
      remove: async (path) => {
        await supabase!.storage.from("entry-photos").remove([path]);
      },
    });
  }
  const syncPending = useCallback(async () => {
    if (!session || !navigator.onLine || syncing.current) return;
    syncing.current = true;
    try {
      const list = await queued(session.user.id);
      setPending(list.length);
      for (const entry of list) {
        if (currentUser.current !== session.user.id) break;
        await send(entry.input, entry.photo);
        await dequeue(entry.id);
        setPending((n) => Math.max(0, n - 1));
      }
      if (list.length) {
        await refresh();
        notify("Your offline logs are safely synced.");
      }
    } catch {
      notify("Some offline logs are waiting. Try syncing again in Settings.");
    } finally {
      syncing.current = false;
    }
  }, [session, refresh, notify]);
  useEffect(() => {
    if (session)
      queued(session.user.id)
        .then((list) => setPending(list.length))
        .catch(() => {});
    if (online) syncPending();
  }, [session, online, syncPending]);

  async function save(raw: EntryInput, photo?: Blob) {
    const input = normalizeEntry(raw);
    if (demo) {
      if (photo && !input.fake) {
        input.photo_path = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(photo);
        });
      }
      const entry: Entry = {
        ...input,
        user_id: profile.id,
        created_at: new Date().toISOString(),
        local_date: localDate(input.occurred_at, input.timezone),
      };
      const next = [entry, ...entries.filter((e) => e.id !== entry.id)].sort(
        (a, b) => b.occurred_at.localeCompare(a.occurred_at),
      );
      try {
        localStorage.setItem("daily-dump-demo-v1", JSON.stringify(next));
      } catch {
        throw new Error("Device storage is full. Try a smaller picture.");
      }
      setEntries(next);
      notify(
        input.fake
          ? "False alarm noted. It happens."
          : "Another one for the history books.",
      );
      return;
    }
    if (!navigator.onLine) {
      const entry: PendingEntry = {
        id: input.id,
        userId: session!.user.id,
        input,
        photo: input.fake ? undefined : photo,
      };
      await queue(entry);
      setPending((await queued(session!.user.id)).length);
      notify("Saved on this device. We’ll sync it when you’re back online.");
      return;
    }
    const old = entries.find((e) => e.id === input.id);
    const savedPath = await send(input, input.fake ? undefined : photo);
    if (old?.photo_path && old.photo_path !== savedPath)
      await supabase!.storage.from("entry-photos").remove([old.photo_path]);
    await refresh();
    notify(
      old
        ? "Entry updated."
        : input.fake
          ? "False alarm noted. It happens."
          : "Another one for the history books.",
    );
  }
  async function remove(entry: Entry) {
    if (entry.user_id !== profile.id)
      throw new Error("You can only delete your own logs.");
    if (!demo && !navigator.onLine)
      throw new Error("Connect to the internet to delete this log.");
    if (!demo && syncing.current)
      throw new Error(
        "Offline logs are still syncing. Try deleting again in a moment.",
      );
    if (demo) {
      const next = entries.filter((e) => e.id !== entry.id);
      localStorage.setItem("daily-dump-demo-v1", JSON.stringify(next));
      setEntries(next);
    } else {
      const { error } = await supabase!
        .from("entries")
        .delete()
        .eq("id", entry.id)
        .eq("user_id", session!.user.id);
      if (error) throw error;
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      try {
        await dequeue(entry.id);
        setPending((await queued(session!.user.id)).length);
      } catch {
        /* The server deletion succeeded even if local storage is unavailable. */
      }
      if (entry.photo_path)
        await supabase!.storage.from("entry-photos").remove([entry.photo_path]);
      await refresh();
    }
    notify("Entry deleted.");
  }
  async function updateProfile(update: Partial<Profile>) {
    if (demo) {
      setProfile((p) => ({ ...p, ...update }));
      return;
    }
    const { error } = await supabase!
      .from("profiles")
      .update(update)
      .eq("id", session!.user.id);
    if (error) throw error;
    await refresh();
  }
  async function join(code: string) {
    if (demo) throw new Error("Create an account to invite your real friends.");
    const { error } = await supabase!.rpc("accept_invite", {
      invite_code: code,
    });
    if (error) throw error;
    await refresh();
    notify("Welcome to each other’s inner circle.");
  }
  async function mute(friendId: string, notifyFriend: boolean) {
    if (demo)
      setFriends((f) =>
        f.map((p) => (p.id === friendId ? { ...p, notify: notifyFriend } : p)),
      );
    else {
      const { error } = await supabase!
        .from("friendships")
        .update({ notify: notifyFriend })
        .eq("user_id", profile.id)
        .eq("friend_id", friendId);
      if (error) throw error;
      await refresh();
    }
  }
  async function removeFriend(id: string) {
    if (demo) setFriends((f) => f.filter((p) => p.id !== id));
    else {
      const { error } = await supabase!.rpc("remove_friend", { other_id: id });
      if (error) throw error;
      await refresh();
    }
    notify("Friend removed from your circle.");
  }
  async function react(entryId: string) {
    const mine = reactions.some(
      (r) => r.entry_id === entryId && r.user_id === profile.id,
    );
    if (!demo) {
      const q = supabase!.from("reactions");
      const { error } = mine
        ? await q.delete().eq("entry_id", entryId).eq("user_id", profile.id)
        : await q.insert({ entry_id: entryId, user_id: profile.id });
      if (error) throw error;
    }
    setReactions((r) =>
      mine
        ? r.filter((x) => !(x.entry_id === entryId && x.user_id === profile.id))
        : [...r, { entry_id: entryId, user_id: profile.id }],
    );
  }
  async function signOut() {
    clearDraft(session?.user.id || profile.id);
    await clearDraftPhoto(session?.user.id || profile.id).catch(() => {});
    if (session) {
      await clearQueue(session.user.id);
      try {
        if ("serviceWorker" in navigator) {
          const registration = await navigator.serviceWorker.getRegistration();
          const subscription =
            await registration?.pushManager.getSubscription();
          if (subscription) {
            await api(
              "push",
              { endpoint: subscription.endpoint },
              "DELETE",
            ).catch(() => {});
            await subscription.unsubscribe();
          }
        }
      } catch {}
      const { error } = await supabase!.auth.signOut();
      if (error) await supabase!.auth.signOut({ scope: "local" });
    }
    setSession(null);
    notify("You’re signed out.");
  }
  return {
    demo,
    authReady,
    session,
    profile,
    friends,
    entries,
    inviteCode,
    loading,
    loadError,
    pending,
    online,
    reactions,
    refresh,
    save,
    remove,
    updateProfile,
    join,
    mute,
    removeFriend,
    react,
    signOut,
    syncPending,
  };
}
export type AppData = ReturnType<typeof useData>;
