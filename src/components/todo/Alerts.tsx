import { BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import type { usePushNotifications } from "@/hooks/usePushNotifications";
import type { PushStatus } from "@/lib/push";

type Push = ReturnType<typeof usePushNotifications>;

function onIphoneBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const installed = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  return ios && !installed;
}

/** Why alerts are off on this device, in plain words, and whether a button can fix it. */
export function alertWords(status: PushStatus): { text: string; action: "turn-on" | "open-tab" | null } {
  switch (status) {
    case "disabled":
      return { text: "Turn them on to be reminded here, even when Site 99 is closed.", action: "turn-on" };
    case "denied":
      return { text: "Alerts are blocked for Site 99 in this browser. Open the browser's site settings, allow notifications, then reload this page.", action: null };
    case "unsupported":
      return onIphoneBrowser()
        ? { text: "On an iPhone, alerts only work from the Home Screen. In Safari, tap Share, then Add to Home Screen. Open Site 99 from that icon and turn alerts on there.", action: null }
        : { text: "This browser cannot show alerts. Use Chrome, or Safari on an iPhone with Site 99 added to the Home Screen.", action: null };
    case "open-in-new-tab":
      return { text: "Alerts cannot be turned on inside this window. Open Site 99 in its own tab, then turn them on.", action: "open-tab" };
    case "not-configured":
      return { text: "Alerts are not set up for Site 99 yet. Ask your System Administrator.", action: null };
    default:
      return { text: "", action: null };
  }
}

function AlertAction({ push }: { push: Push }) {
  const { action } = alertWords(push.status);
  if (action === "turn-on") return <Button className="min-h-11 shrink-0" disabled={push.busy} onClick={push.enable}>{push.busy ? "Turning on…" : "Turn on"}</Button>;
  if (action === "open-tab") return <Button asChild variant="outline" className="min-h-11 shrink-0"><a href={window.location.href} target="_blank" rel="noreferrer">Open in a new tab</a></Button>;
  return null;
}

/** Shown on the To-Do page while this device cannot ring. */
export function AlertsOffCard({ push }: { push: Push }) {
  const mobile = useIsMobile();
  if (push.status === "checking" || push.status === "enabled") return null;
  return (
    <section aria-label="Alerts are off" className="mb-4 flex flex-col gap-3 rounded-xl border border-signal/40 bg-signal/10 p-4 sm:flex-row sm:items-center">
      <BellOff aria-hidden className="h-5 w-5 shrink-0 text-signal" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-ink">Alerts are off on this {mobile ? "phone" : "computer"}. Your reminders will not ring.</h2>
        <p className="mt-1 text-sm text-ink-soft">{alertWords(push.status).text}</p>
      </div>
      <AlertAction push={push} />
    </section>
  );
}

export function ReminderSettingsDialog({ open, onOpenChange, push }: { open: boolean; onOpenChange: (open: boolean) => void; push: Push }) {
  const on = push.status === "enabled";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-paper-raised text-ink">
        <DialogHeader>
          <DialogTitle>Reminder settings</DialogTitle>
          <DialogDescription>How Site 99 reminds you about your own to-dos.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="rounded-xl border border-rule p-4">
            <div className="flex items-start gap-3">
              {on ? <BellRing aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-acc-lime" /> : <BellOff aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-signal" />}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">Alerts on this device</h3>
                <p className="mt-1 text-sm text-ink-soft">
                  {push.status === "checking" ? "Checking…" : on ? "On. Reminders ring here, even when Site 99 is closed." : `Off. ${alertWords(push.status).text}`}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {on ? <Button variant="outline" className="min-h-11" disabled={push.busy} onClick={push.disable}>Turn off here</Button> : <AlertAction push={push} />}
            </div>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-rule p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Morning list</span>
              <span className="mt-1 block text-sm text-ink-soft">One alert after 08:00 saying how many of your to-dos are due today.</span>
            </span>
            <Switch checked={push.preferences.morning_list_enabled} onCheckedChange={(v) => push.updatePreference("morning_list_enabled", v)} aria-label="Morning list" />
          </label>

          <div className="rounded-xl border border-rule p-4">
            <h3 className="text-sm font-semibold">Send a test alert</h3>
            <p className="mt-1 text-sm text-ink-soft">{on ? "It should reach this device within a minute." : "Turn alerts on first, then test them."}</p>
            <Button variant="outline" className="mt-3 min-h-11" disabled={!on} onClick={push.sendTest}>Send a test alert</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
