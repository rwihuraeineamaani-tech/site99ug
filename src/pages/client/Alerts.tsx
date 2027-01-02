import { useClient, useAct } from "@/components/client/ctx";
import { Card, Page, Soft, Toggle } from "@/components/client/kit";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { tell, type AlertKey } from "@/lib/clientApp";

export default function ClientAlerts() {
  const { c, base, can, refresh, userId, preview } = useClient(), act = useAct(), { status, busy, enable, disable } = usePushNotifications(preview ? null : userId), off = c.me?.alerts_off ?? [];
  const note = { denied: "Blocked in this phone's settings. Turn them on there first.", unsupported: "On an iPhone, add this app to your home screen first.", "open-in-new-tab": "Open the app in its own tab first.", "not-configured": "Not ready on this device yet." }[status as string] ?? "This is the switch for the device in your hand.";
  const all: [AlertKey, string, boolean][] = [["yes", "A post needs your yes", c.approves], ["live", "Your post is live", can("posts")], ["shoot", "Shoot days", can("shoots")], ["month", "Your month in numbers", can("results")], ["money", "A new invoice", can("money")]];
  const set = async (k: AlertKey, on: boolean) => { if (await act(() => tell("client_alerts_set", { _off: on ? off.filter((x) => x !== k) : [...off, k] }))) refresh(); };
  return (
    <Page title="Alerts" sub="What we tell you about" back={`${base}/more`} wide>
      <Card className="!py-1.5"><Toggle first name="Alerts on this device" note={note} on={preview || status === "enabled"} disabled={busy || preview || !["enabled", "disabled"].includes(status)} set={(v) => void (v ? enable() : disable())} /></Card>
      {c.ready && (c.me || preview) && <Card className="!py-1.5">{all.filter((x) => x[2]).map(([k, n], i) => <Toggle key={k} first={!i} name={n} on={!off.includes(k)} set={(v) => set(k, v)} />)}</Card>}
      <Soft>An invoice alert never shows the amount on your screen.</Soft>
    </Page>
  );
}
