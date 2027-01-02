import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const id = "a1234567-1234-1234-1234-123456789abc";
const target = `https://besit.test/?page=feed&entry=${id}`;
function worker(windows: any[] = []) {
  const listeners: Record<string, (event: any) => void> = {};
  const self = {
    location: { origin: "https://besit.test" },
    addEventListener: (type: string, handler: (event: any) => void) =>
      (listeners[type] = handler),
    registration: { showNotification: vi.fn().mockResolvedValue(undefined) },
    clients: {
      matchAll: vi.fn().mockResolvedValue(windows),
      openWindow: vi.fn().mockResolvedValue(undefined),
    },
  };
  runInNewContext(
    readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"),
    { self, URL, navigator: { language: "en" } },
  );
  return {
    self,
    async fire(type: string, event: any) {
      let work: Promise<unknown> | undefined;
      listeners[type]({
        ...event,
        waitUntil: (promise: Promise<unknown>) => (work = promise),
      });
      await work;
    },
  };
}
describe("notification deep links", () => {
  it("stores the log target and launches it when the app is closed", async () => {
    const w = worker();
    await w.fire("push", {
      data: {
        json: () => ({
          title: "Perfect!",
          body: "Andrew",
          entryId: id,
          tag: id,
        }),
      },
    });
    const options = w.self.registration.showNotification.mock.calls[0][1];
    expect(options.badge).toBe("/icon-notification-badge.png");
    expect(options.icon).toBe("/icon-192.png");
    expect(options.data.url).toBe(target);
    const close = vi.fn();
    await w.fire("notificationclick", {
      notification: { data: options.data, tag: id, close },
    });
    expect(close).toHaveBeenCalled();
    expect(w.self.clients.openWindow).toHaveBeenCalledWith(target);
  });
  it("reuses an open app and focuses the matching log", async () => {
    const focus = vi.fn().mockResolvedValue(undefined);
    const navigate = vi.fn().mockResolvedValue({ focus });
    const w = worker([{ url: "https://besit.test/?page=log", navigate }]);
    await w.fire("notificationclick", {
      notification: { data: { entryId: id }, tag: id, close: vi.fn() },
    });
    expect(navigate).toHaveBeenCalledWith(target);
    expect(focus).toHaveBeenCalled();
    expect(w.self.clients.openWindow).not.toHaveBeenCalled();
  });
  it("uses the tag on old notifications and rejects external destinations", async () => {
    const w = worker();
    await w.fire("notificationclick", {
      notification: {
        data: { url: "https://evil.test" },
        tag: id,
        close: vi.fn(),
      },
    });
    expect(w.self.clients.openWindow).toHaveBeenCalledWith(target);
    w.self.clients.openWindow.mockClear();
    await w.fire("notificationclick", {
      notification: {
        data: { url: "https://evil.test/?entry=" + id },
        tag: "circle-update",
        close: vi.fn(),
      },
    });
    expect(w.self.clients.openWindow).toHaveBeenCalledWith(
      "https://besit.test/?page=feed",
    );
  });
  it("opens a new window if the existing window cannot navigate", async () => {
    const w = worker([
      {
        url: "https://besit.test/",
        navigate: vi.fn().mockRejectedValue(new Error("Window closed")),
      },
    ]);
    await w.fire("notificationclick", {
      notification: { data: { entryId: id }, close: vi.fn() },
    });
    expect(w.self.clients.openWindow).toHaveBeenCalledWith(target);
  });
});
