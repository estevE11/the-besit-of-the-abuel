import { useEffect, useRef, useState } from "react";
import { Camera, LoaderCircle } from "lucide-react";
import Modal from "./Modal";
import { t as tr } from "../lib/language";
import "./CameraCapture.css";

function isPermissionError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === "NotAllowedError" || name === "PermissionDeniedError";
}

export default function CameraCapture({
  onCapture,
  onClose,
}: {
  onCapture: (file: File) => Promise<void>;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function stop() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  useEffect(() => {
    let active = true;
    async function acquireStream(): Promise<MediaStream> {
      const attempts: MediaStreamConstraints[] = [
        {
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1600 },
            height: { ideal: 1200 },
          },
        },
        { audio: false, video: { facingMode: "environment" } },
        { audio: false, video: true },
      ];
      let lastError: unknown;
      for (const constraints of attempts) {
        try {
          return await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err) {
          lastError = err;
          if (isPermissionError(err)) throw err;
        }
      }
      throw lastError ?? new Error("Unavailable");
    }
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error("Unavailable");
        const camera = await acquireStream();
        if (!active) {
          camera.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = camera;
        const el = video.current;
        if (el) {
          el.muted = true;
          el.playsInline = true;
          el.setAttribute("playsinline", "");
          el.srcObject = camera;
          if (el.readyState >= 2) setReady(true);
          try {
            await el.play();
          } catch (err) {
            const name = (err as { name?: string } | null)?.name;
            if (!active || name === "AbortError") return;
            if (el.readyState >= 2) setReady(true);
            else throw err;
          }
          if (active && el.readyState >= 2) setReady(true);
        }
      } catch {
        if (active) {
          stop();
          setError(
            tr(
              "Could not start the camera. Allow camera access in Chrome, or use the phone camera below.",
            ),
          );
        }
      }
    }
    void start();
    const pause = () => {
      if (document.hidden) {
        active = false;
        stop();
        setReady(false);
        setError(tr("Camera paused. Close and reopen it to continue."));
      }
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      active = false;
      stop();
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  function markReady() {
    const el = video.current;
    if (el && el.readyState >= 1 && el.videoWidth > 0 && el.videoHeight > 0)
      setReady(true);
  }
  async function accept(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    stop();
    try {
      await onCapture(file);
      onClose();
    } finally {
      setBusy(false);
    }
  }
  async function capture() {
    const frame = video.current;
    if (!frame || !ready || !frame.videoWidth || !frame.videoHeight || busy)
      return;
    setBusy(true);
    try {
      const scale = Math.min(
        1,
        1200 / Math.max(frame.videoWidth, frame.videoHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(frame.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(frame.videoHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Empty frame"))),
          "image/jpeg",
          0.85,
        ),
      );
      stop();
      await onCapture(new File([blob], "camera.jpg", { type: "image/jpeg" }));
      onClose();
    } catch {
      stop();
      setReady(false);
      setError(
        tr("Could not take this photo. Please close the camera and try again."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={tr("Take photo")} onClose={onClose}>
      <div className="camera-capture">
        {!error && (
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            aria-label={tr("Camera preview")}
            onLoadedMetadata={markReady}
            onLoadedData={markReady}
            onCanPlay={markReady}
          />
        )}
        {error ? (
          <>
            <p role="alert">{error}</p>
            <label className="camera-native-fallback">
              {tr("Use phone camera")}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label={tr("Take a photo with your camera")}
                disabled={busy}
                onChange={(event) => void accept(event.target.files?.[0])}
              />
            </label>
          </>
        ) : (
          <>
            <button
              className="primary-button"
              type="button"
              disabled={!ready || busy}
              onClick={capture}
            >
              {ready && !busy ? (
                <Camera size={20} />
              ) : (
                <LoaderCircle size={20} className="spin" />
              )}
              {tr(
                busy
                  ? "Preparing photo…"
                  : ready
                    ? "Take photo"
                    : "Starting camera…",
              )}
            </button>
            <label className="camera-native-secondary">
              {tr("Use phone camera")}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label={tr("Open phone camera app")}
                disabled={busy}
                onChange={(event) => void accept(event.target.files?.[0])}
              />
            </label>
          </>
        )}
      </div>
    </Modal>
  );
}
