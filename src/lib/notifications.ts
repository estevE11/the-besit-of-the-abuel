import { api } from "./supabase";
import type { AppData } from "./useData";
import { getLanguage } from "./language";
export async function enablePush(data: AppData) {
  if (
    !("Notification" in window) ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  )
    throw new Error(
      "Push isn’t available here. On iPhone, add the app to your Home Screen, then open it from there.",
    );
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key)
    throw new Error(
      "Notifications are still being configured. Please try again later.",
    );
  // Keep the permission prompt in the direct user gesture, before any network work.
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    throw new Error(
      "Notifications are blocked. You can enable them in your browser or phone settings.",
    );
  const registration = await navigator.serviceWorker.ready;
  const bytes = Uint8Array.from(
    atob(key.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription)
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytes.buffer,
    });
  await api("push", { ...subscription.toJSON(), language: getLanguage() });
  await data.updateProfile({ push_enabled: true });
}
