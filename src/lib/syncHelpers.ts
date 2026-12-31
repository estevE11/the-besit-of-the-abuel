import { ApiError } from "./supabase";

export const REALTIME_DEBOUNCE_MS = 400;
export const POLL_INTERVAL_MS = 120_000;
export const VISIBILITY_STALE_MS = 5_000;

export function createRefreshCoalescer(run: () => Promise<void>) {
  let inFlight: Promise<void> | null = null;
  let trailing = false;

  return (): Promise<void> => {
    if (inFlight) {
      trailing = true;
      return inFlight;
    }
    inFlight = (async () => {
      try {
        do {
          trailing = false;
          await run();
        } while (trailing);
      } finally {
        inFlight = null;
        trailing = false;
      }
    })();
    return inFlight;
  };
}

export function shouldRefreshOnVisibility(
  visibilityState: string,
  lastSucceededAt: number,
  now: number,
  staleMs = VISIBILITY_STALE_MS,
): boolean {
  return (
    visibilityState === "visible" &&
    (lastSucceededAt === 0 || now - lastSucceededAt >= staleMs)
  );
}

export function isDefinitiveClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

export async function saveEntryWithCleanup<
  T extends { id: string; photo_path: string | null },
>(
  input: T,
  photo: Blob | undefined,
  deps: {
    userId: string;
    upload: (path: string, blob: Blob) => Promise<void>;
    save: (payload: T) => Promise<unknown>;
    remove: (path: string) => Promise<void>;
    makeId?: () => string;
  },
): Promise<string | null> {
  let path = input.photo_path;
  let uploadedPath: string | null = null;
  if (photo) {
    path = `${deps.userId}/${input.id}-${(deps.makeId ?? (() => crypto.randomUUID()))()}.jpg`;
    await deps.upload(path, photo);
    uploadedPath = path;
  }
  try {
    await deps.save({ ...input, photo_path: path });
  } catch (error) {
    // Only remove a newly uploaded object on definitive 4xx rejections where the RPC did not commit.
    // Keep it on network errors / 5xx because the transaction may already have committed.
    if (uploadedPath && isDefinitiveClientError(error)) {
      try {
        await deps.remove(uploadedPath);
      } catch {
        /* Best-effort cleanup; rethrow the original save error. */
      }
    }
    throw error;
  }
  return path;
}

export type ProfileFormState = {
  profileId: string;
  name: string;
  zone: string;
  nameDirty: boolean;
  zoneDirty: boolean;
};

export function syncProfileForm(
  current: ProfileFormState,
  profile: { id: string; display_name: string; timezone: string },
): ProfileFormState {
  if (current.profileId !== profile.id) {
    return {
      profileId: profile.id,
      name: profile.display_name,
      zone: profile.timezone,
      nameDirty: false,
      zoneDirty: false,
    };
  }
  const nextName = current.nameDirty ? current.name : profile.display_name;
  const nextZone = current.zoneDirty ? current.zone : profile.timezone;
  if (nextName === current.name && nextZone === current.zone) return current;
  return {
    ...current,
    name: nextName,
    zone: nextZone,
  };
}
