import { useState } from "react";
import { createRoot } from "react-dom/client";
import Settings from "../../src/components/Settings";
import { demoProfile } from "../../src/lib/demo";
import type { AppData } from "../../src/lib/useData";

export function mountSettings() {
  document.getElementById("root")!.hidden = true;
  const host = document.createElement("div");
  document.body.append(host);
  function Harness() {
    const [profile, setProfile] = useState({
      ...demoProfile,
      push_enabled: true,
    });
    const data = {
      demo: false,
      profile,
      entries: [],
      pending: 0,
      updateProfile: async (patch: Partial<typeof profile>) => {
        window.dispatchEvent(
          new CustomEvent("profile-update", { detail: patch }),
        );
        setProfile((current) => ({ ...current, ...patch }));
      },
    } as unknown as AppData;
    return (
      <Settings
        data={data}
        notify={() => {}}
        authenticate={() => {}}
        install={() => {}}
        installEvent={null}
      />
    );
  }
  createRoot(host).render(<Harness />);
}
