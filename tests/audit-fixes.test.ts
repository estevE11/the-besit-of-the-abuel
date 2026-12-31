import { describe, it, expect, vi, beforeEach } from "vitest";

const pushState = vi.hoisted(() => ({
  deleteError: null as { message: string } | null,
  countError: null as { message: string } | null,
  remainingCount: 0 as number | null,
  deleteFilters: [] as [string, unknown][],
  countFilters: [] as [string, unknown][],
  countOptions: null as Record<string, unknown> | null,
}));

vi.mock("../api/_lib/auth.js", () => ({
  authenticate: async () => ({ user: { id: "user-1" } }),
  adminClient: () => ({
    from: (table: string) => {
      if (table !== "push_subscriptions")
        throw new Error(`Unexpected table: ${table}`);
      return {
        delete: () => {
          const chain: Record<string, any> = {};
          chain.eq = (col: string, val: unknown) => {
            pushState.deleteFilters.push([col, val]);
            return chain;
          };
          chain.then = (resolve: any) =>
            Promise.resolve({ error: pushState.deleteError }).then(resolve);
          return chain;
        },
        select: (_cols: string, options?: Record<string, unknown>) => {
          pushState.countOptions = options ?? null;
          const chain: Record<string, any> = {};
          chain.eq = (col: string, val: unknown) => {
            pushState.countFilters.push([col, val]);
            return chain;
          };
          chain.then = (resolve: any) =>
            Promise.resolve({
              count: pushState.remainingCount,
              error: pushState.countError,
            }).then(resolve);
          return chain;
        },
      };
    },
  }),
}));

import pushHandler from "../api/push";
import { ApiError } from "../src/lib/supabase";
import {
  POLL_INTERVAL_MS,
  REALTIME_DEBOUNCE_MS,
  VISIBILITY_STALE_MS,
  createRefreshCoalescer,
  isDefinitiveClientError,
  saveEntryWithCleanup,
  shouldRefreshOnVisibility,
  syncProfileForm,
} from "../src/lib/syncHelpers";
import { spanish } from "../src/lib/es";

function mockRes() {
  const res: Record<string, any> = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

describe("api/push DELETE remaining count", () => {
  beforeEach(() => {
    pushState.deleteError = null;
    pushState.countError = null;
    pushState.remainingCount = 0;
    pushState.deleteFilters = [];
    pushState.countFilters = [];
    pushState.countOptions = null;
  });

  it("returns remaining > 0 when other devices stay subscribed", async () => {
    pushState.remainingCount = 2;
    const res = mockRes();
    await pushHandler(
      {
        method: "DELETE",
        body: { endpoint: "https://fcm.googleapis.com/device-a" },
      } as any,
      res as any,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true, remaining: 2 });
    expect(pushState.deleteFilters).toEqual([
      ["user_id", "user-1"],
      ["endpoint", "https://fcm.googleapis.com/device-a"],
    ]);
    expect(pushState.countOptions).toEqual({ count: "exact", head: true });
    expect(pushState.countFilters).toEqual([["user_id", "user-1"]]);
  });

  it("returns remaining: 0 when the last device is removed (including null count)", async () => {
    pushState.remainingCount = null;
    const res = mockRes();
    await pushHandler(
      {
        method: "DELETE",
        body: { endpoint: "https://fcm.googleapis.com/device-a" },
      } as any,
      res as any,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true, remaining: 0 });
  });

  it("rejects missing endpoint with 400", async () => {
    const res = mockRes();
    await pushHandler({ method: "DELETE", body: {} } as any, res as any);
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Missing endpoint." });
  });

  it("returns 500 when delete fails", async () => {
    pushState.deleteError = { message: "boom" };
    const res = mockRes();
    await pushHandler(
      {
        method: "DELETE",
        body: { endpoint: "https://fcm.googleapis.com/device-a" },
      } as any,
      res as any,
    );
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "Could not disable this device." });
  });

  it("returns 500 when remaining count query fails", async () => {
    pushState.countError = { message: "count boom" };
    const res = mockRes();
    await pushHandler(
      {
        method: "DELETE",
        body: { endpoint: "https://fcm.googleapis.com/device-a" },
      } as any,
      res as any,
    );
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "Could not disable this device." });
  });
});

describe("ApiError and failed entry photo cleanup", () => {
  const baseInput = { id: "entry-1", photo_path: "user-1/old.jpg" };
  const photo = new Blob(["jpeg"], { type: "image/jpeg" });

  it("classifies 4xx ApiErrors as definitive client errors only", () => {
    const err400 = new ApiError("Bad request", 400);
    expect(err400).toBeInstanceOf(Error);
    expect(err400).toBeInstanceOf(ApiError);
    expect(err400.status).toBe(400);

    expect(isDefinitiveClientError(err400)).toBe(true);
    expect(isDefinitiveClientError(new ApiError("Forbidden", 403))).toBe(true);
    expect(isDefinitiveClientError(new ApiError("Conflict", 409))).toBe(true);
    expect(isDefinitiveClientError(new ApiError("Unprocessable", 422))).toBe(
      true,
    );
    expect(isDefinitiveClientError(new ApiError("Server", 500))).toBe(false);
    expect(isDefinitiveClientError(new ApiError("Unavailable", 503))).toBe(
      false,
    );
    expect(isDefinitiveClientError(new TypeError("Failed to fetch"))).toBe(
      false,
    );
    expect(isDefinitiveClientError(new Error("Generic"))).toBe(false);
  });

  it("removes newly uploaded photo on 4xx ApiError and rethrows original error", async () => {
    const upload = vi.fn(async () => {});
    const remove = vi.fn(async () => {});
    const apiErr = new ApiError("Invalid entry.", 400);
    const save = vi.fn(async () => {
      throw apiErr;
    });

    await expect(
      saveEntryWithCleanup(baseInput, photo, {
        userId: "user-1",
        upload,
        save,
        remove,
        makeId: () => "uuid-1",
      }),
    ).rejects.toBe(apiErr);

    expect(upload).toHaveBeenCalledWith("user-1/entry-1-uuid-1.jpg", photo);
    expect(remove).toHaveBeenCalledWith("user-1/entry-1-uuid-1.jpg");
  });

  it("swallows cleanup errors and still surfaces the original 4xx ApiError", async () => {
    const apiErr = new ApiError("Invalid photo owner.", 403);
    const remove = vi.fn(async () => {
      throw new Error("storage offline");
    });

    await expect(
      saveEntryWithCleanup(baseInput, photo, {
        userId: "user-1",
        upload: async () => {},
        save: async () => {
          throw apiErr;
        },
        remove,
        makeId: () => "uuid-2",
      }),
    ).rejects.toBe(apiErr);

    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("keeps newly uploaded photo on 5xx and network errors", async () => {
    const remove = vi.fn(async () => {});
    for (const err of [
      new ApiError("Server error", 500),
      new TypeError("Failed to fetch"),
    ]) {
      await expect(
        saveEntryWithCleanup(baseInput, photo, {
          userId: "user-1",
          upload: async () => {},
          save: async () => {
            throw err;
          },
          remove,
          makeId: () => "uuid-3",
        }),
      ).rejects.toBe(err);
    }
    expect(remove).not.toHaveBeenCalled();
  });

  it("does not remove existing photo_path when no new photo was uploaded", async () => {
    const remove = vi.fn(async () => {});
    const upload = vi.fn(async () => {});
    const apiErr = new ApiError("Validation failed", 422);

    await expect(
      saveEntryWithCleanup(baseInput, undefined, {
        userId: "user-1",
        upload,
        save: async () => {
          throw apiErr;
        },
        remove,
      }),
    ).rejects.toBe(apiErr);

    expect(upload).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("returns uploaded path on success without cleanup", async () => {
    const remove = vi.fn(async () => {});
    const path = await saveEntryWithCleanup(baseInput, photo, {
      userId: "user-1",
      upload: async () => {},
      save: async () => ({ ok: true }),
      remove,
      makeId: () => "uuid-ok",
    });

    expect(path).toBe("user-1/entry-1-uuid-ok.jpg");
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("refresh coalescing, polling constants, and visibility gating", () => {
  it("uses reduced polling and debounced realtime constants", () => {
    expect(POLL_INTERVAL_MS).toBe(120_000);
    expect(REALTIME_DEBOUNCE_MS).toBe(400);
    expect(VISIBILITY_STALE_MS).toBe(5_000);
  });

  it("coalesces overlapping refreshes into a single trailing run", async () => {
    let active = 0;
    let maxActive = 0;
    let runs = 0;
    let releaseFirst!: () => void;

    const coalesced = createRefreshCoalescer(async () => {
      runs += 1;
      active += 1;
      maxActive = Math.max(maxActive, active);
      if (runs === 1) {
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      active -= 1;
    });

    const p1 = coalesced();
    const p2 = coalesced();
    const p3 = coalesced();
    expect(runs).toBe(1);
    releaseFirst();
    await Promise.all([p1, p2, p3]);

    expect(maxActive).toBe(1);
    expect(runs).toBe(2);
  });

  it("resets cleanly if a refresh rejects", async () => {
    let runs = 0;
    const coalesced = createRefreshCoalescer(async () => {
      runs += 1;
      if (runs === 1) throw new Error("network");
    });

    await expect(coalesced()).rejects.toThrow("network");
    await expect(coalesced()).resolves.toBeUndefined();
    expect(runs).toBe(2);
  });

  it("skips visibilitychange refreshes within 5s of the last success", () => {
    expect(shouldRefreshOnVisibility("hidden", 0, 10_000)).toBe(false);
    expect(shouldRefreshOnVisibility("visible", 0, 100)).toBe(true);
    expect(shouldRefreshOnVisibility("visible", 10_000, 14_999)).toBe(false);
    expect(shouldRefreshOnVisibility("visible", 10_000, 15_000)).toBe(true);
  });
});

describe("syncProfileForm", () => {
  it("resyncs clean fields when server profile loads or refreshes", () => {
    const initial = {
      profileId: "u1",
      name: "You",
      zone: "UTC",
      nameDirty: false,
      zoneDirty: false,
    };
    const next = syncProfileForm(initial, {
      id: "u1",
      display_name: "Marta",
      timezone: "Europe/Madrid",
    });
    expect(next).toEqual({
      profileId: "u1",
      name: "Marta",
      zone: "Europe/Madrid",
      nameDirty: false,
      zoneDirty: false,
    });
    expect(
      syncProfileForm(next, {
        id: "u1",
        display_name: "Marta",
        timezone: "Europe/Madrid",
      }),
    ).toBe(next);
  });

  it("preserves dirty fields while syncing clean fields", () => {
    const dirtyName = {
      profileId: "u1",
      name: "Local Edit",
      zone: "UTC",
      nameDirty: true,
      zoneDirty: false,
    };
    const synced = syncProfileForm(dirtyName, {
      id: "u1",
      display_name: "Server Name",
      timezone: "America/Chicago",
    });
    expect(synced).toEqual({
      profileId: "u1",
      name: "Local Edit",
      zone: "America/Chicago",
      nameDirty: true,
      zoneDirty: false,
    });
  });

  it("resets form values and dirty flags when profile ID changes", () => {
    const dirty = {
      profileId: "u1",
      name: "Draft",
      zone: "Europe/Madrid",
      nameDirty: true,
      zoneDirty: true,
    };
    expect(
      syncProfileForm(dirty, {
        id: "u2",
        display_name: "Alex",
        timezone: "America/Chicago",
      }),
    ).toEqual({
      profileId: "u2",
      name: "Alex",
      zone: "America/Chicago",
      nameDirty: false,
      zoneDirty: false,
    });
  });
});

describe("Spanish translations for per-device push messages", () => {
  it("provides translations for all new notification messages", () => {
    expect(
      spanish[
        "Notifications turned off on this device. Other devices remain enabled."
      ],
    ).toBeTruthy();
    expect(
      spanish["Off on this device. Other devices remain enabled."],
    ).toBeTruthy();
    expect(spanish["Active on this device."]).toBeTruthy();
  });
});
