import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { useState } from "react";
import { ArrowUpRight, LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import Modal from "./Modal";
import { Logo } from "./Art";
import { supabase } from "../lib/supabase";
import { browserZone } from "../lib/model";
export default function Auth({
  onClose,
  notify,
  invite,
  initialMode = "signup",
}: {
  onClose: () => void;
  notify: (m: string) => void;
  invite?: string;
  initialMode?: "signup" | "signin";
}) {
  const [mode, setMode] = useState<"signup" | "signin" | "reset">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!supabase) {
      setError(
        tr(
          "The live app is still being connected. The demo is available in the meantime.",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const redirect = new URL("/", window.location.origin);
      if (invite) redirect.searchParams.set("invite", invite);
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name.trim(), timezone: browserZone() },
            emailRedirectTo: redirect.toString(),
          },
        });
        if (error) throw error;
        if (data.session) {
          notify(tr("Your very own little corner of the internet. Welcome!"));
          onClose();
        } else setSent(true);
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        notify(tr("Welcome back. Your throne awaits."));
        onClose();
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/?reset=1`,
        });
        if (error) throw error;
        setSent(true);
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={tr("Good shit. Good company.")} onClose={onClose}>
      <div className="auth-body">
        <Logo />
        {sent ? (
          <div className="auth-sent">
            <Mail size={38} />
            <h3>{tr("Check your inbox.")}</h3>
            <p>
              {mode === "reset"
                ? tr("Follow the link to choose a new password.")
                : tr(
                    "Confirm your email and come back to start your first chapter.",
                  )}
            </p>
            <p className="muted">
              {tr("Sent to ")}
              {email}
              {tr(". Check spam if it’s taking a while.")}
            </p>
          </div>
        ) : (
          <>
            <h3>
              {mode === "signup"
                ? tr("Every legend starts somewhere.")
                : mode === "signin"
                  ? tr("Back for more?")
                  : tr("Let’s get you back in.")}
            </h3>
            <p className="muted">
              {mode === "signup"
                ? tr(
                    "A private account. An invite-only circle. A surprisingly good time.",
                  )
                : mode === "reset"
                  ? tr("We’ll email you a secure password reset link.")
                  : tr("Sign in to pick up where you left off.")}
            </p>
            <form className="auth-form" onSubmit={submit}>
              {mode === "signup" && (
                <label>
                  {tr("Your name")}
                  <input
                    autoComplete="nickname"
                    required
                    minLength={1}
                    maxLength={40}
                    placeholder={tr("What should we call you?")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              )}
              <label>
                {tr("Email address")}
                <input
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {mode !== "reset" && (
                <label>
                  {tr("Password")}
                  <input
                    type="password"
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    required
                    minLength={mode === "signup" ? 10 : 1}
                    placeholder={
                      mode === "signup"
                        ? tr("At least 10 characters")
                        : tr("Your password")
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {tr(error)}
                </p>
              )}
              <button className="primary-button" disabled={busy}>
                {busy ? (
                  <LoaderCircle className="spin" size={17} />
                ) : (
                  <>
                    {mode === "signup"
                      ? tr("Create my account")
                      : mode === "signin"
                        ? tr("Sign in")
                        : tr("Send reset link")}
                    <ArrowUpRight size={17} />
                  </>
                )}
              </button>
            </form>
            <button
              className="auth-mode text-button"
              onClick={() => {
                setMode(mode === "signup" ? "signin" : "signup");
                setError("");
              }}
            >
              {mode === "signup"
                ? tr("Already in the circle? Sign in")
                : tr("New here? Create an account")}
            </button>
            {mode === "signin" &&
              import.meta.env.VITE_EMAIL_RECOVERY_ENABLED === "true" && (
                <button
                  className="text-button"
                  onClick={() => {
                    setMode("reset");
                    setError("");
                  }}
                >
                  {tr("Forgot your password?")}
                </button>
              )}
            <p className="auth-privacy">
              <ShieldCheck size={14} />
              {tr(
                " Your data is yours. No public profiles or searchable directory.",
              )}
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
