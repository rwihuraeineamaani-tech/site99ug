import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/** Pressing a phone alert opens its page here, when the app is already open. */
export default function AlertDoor() {
  const go = useNavigate();
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const hear = (e: MessageEvent) => {
      const m = e.data as { type?: string; path?: string } | null;
      if (m?.type !== "site99:open" || typeof m.path !== "string" || !/^\/(?!\/)/.test(m.path)) return;
      e.ports[0]?.postMessage("ok");
      go(m.path);
    };
    sw.addEventListener("message", hear); sw.startMessages?.();
    return () => sw.removeEventListener("message", hear);
  }, [go]);
  return null;
}
