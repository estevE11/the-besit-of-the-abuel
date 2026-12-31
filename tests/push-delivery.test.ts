import { vi, describe, it, expect, beforeEach } from "vitest";
const state = vi.hoisted(() => ({
  entry: {
    id: "entry",
    user_id: "author",
    visibility: "circle",
    fake: false,
    perfect: true,
    title: "Alberto",
    occurred_at: "2026-12-30T12:00:00Z",
  },
  enabled: [
    { id: "yes", push_enabled: true, push_fake_enabled: true },
    { id: "no", push_enabled: true, push_fake_enabled: false },
  ],
  send: vi.fn(),
  recipientIds: [] as string[],
}));
vi.mock("web-push", () => ({
  setVapidDetails: vi.fn(),
  sendNotification: state.send,
}));
vi.mock("../api/_lib/auth.js", () => ({
  adminClient: () => ({
    from: (table: string) => {
      let single = false;
      const chain: Record<string, any> = {};
      const result = () => ({
        data:
          table === "entries"
            ? single
              ? state.entry
              : []
            : table === "profiles"
              ? single
                ? { display_name: "Andrew" }
                : state.enabled
              : table === "entry_details"
                ? {
                    photo_path: "private/path.jpg",
                    latitude: null,
                    longitude: null,
                    location_shared: false,
                  }
                : table === "friendships"
                  ? state.enabled.map((p) => ({ user_id: p.id }))
                  : state.recipientIds.map((id) => ({
                      endpoint: "https://fcm.googleapis.com/" + id,
                      subscription: { endpoint: id },
                      language: id === "yes" ? "es" : "en",
                    })),
        error: null,
      });
      for (const method of [
        "select",
        "eq",
        "neq",
        "lt",
        "gte",
        "order",
        "limit",
        "delete",
      ])
        chain[method] = () => chain;
      chain.in = (key: string, ids: string[]) => {
        if (table === "push_subscriptions") state.recipientIds = ids;
        return chain;
      };
      chain.single = () => {
        single = true;
        return Promise.resolve(result());
      };
      chain.then = (resolve: any) => Promise.resolve(result()).then(resolve);
      return chain;
    },
  }),
}));
import { notifyFriends } from "../api/_lib/push";
beforeEach(() => {
  vi.stubEnv("VAPID_PUBLIC_KEY", "public");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
  vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
  state.entry.fake = false;
  state.entry.visibility = "circle";
  state.recipientIds = [];
  state.send.mockReset();
  state.send.mockResolvedValue({});
});
describe("push delivery routing", () => {
  it("sends localized personalized payloads to eligible friends", async () => {
    await notifyFriends("author", "entry");
    expect(state.send).toHaveBeenCalledTimes(2);
    const payloads = state.send.mock.calls.map((call) => JSON.parse(call[1]));
    expect(payloads[0].title).toMatch(/^📷 /);
    expect(payloads[0].language).toBe("es");
    expect(payloads[1].title).toBe("📷 Perfect!");
    expect(payloads[1].body).toMatch(/^Andrew/);
    expect(payloads[1].body).toContain("Alberto");
    expect(
      payloads.every((p) => !JSON.stringify(p).includes("private/path")),
    ).toBe(true);
    expect(
      payloads.every(
        (p) =>
          p.tag === "entry" &&
          p.entryId === "entry" &&
          p.url === "/?page=feed&entry=entry",
      ),
    ).toBe(true);
  });
  it("sends fakes only to recipients who opted in", async () => {
    state.entry.fake = true;
    await notifyFriends("author", "entry");
    expect(state.recipientIds).toEqual(["yes"]);
    expect(state.send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(state.send.mock.calls[0][1]).title).not.toContain("📷");
  });
  it("never sends private entries or entries belonging to another author", async () => {
    state.entry.visibility = "private";
    await notifyFriends("author", "entry");
    state.entry.visibility = "circle";
    await notifyFriends("someone-else", "entry");
    expect(state.send).not.toHaveBeenCalled();
  });
});
