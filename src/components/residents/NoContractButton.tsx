import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { red, soft } from "@/components/content/bits";
import { setNoContract } from "@/lib/performance";

/** Founders can keep a client active when there is no contract to follow. */
export default function NoContractButton({ id, name, active, onDone }: { id: string; name: string; active: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await setNoContract(id, !active); toast.success(active ? "Their status follows contracts again." : `${name} is active.`); setOpen(false); onDone(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  return <><button type="button" onClick={() => setOpen(true)} className="ctl eyebrow focus-ring px-4 py-2">{active ? "Active without a contract" : "Make active without a contract"}</button>
    <Panel title={active ? "Follow contracts again?" : `Make ${name} active?`} open={open} onClose={() => setOpen(false)}><div className="grid gap-4"><p className="text-base">{active ? "They go back to Onboarding until a signed contract is running." : "A client is normally active only while a signed contract runs. This keeps them active without one. Open onboarding steps stay open."}</p><button type="button" disabled={busy} onClick={() => void go()} className={red}>{active ? "Follow contracts" : "Make active"}</button><button type="button" onClick={() => setOpen(false)} className={soft}>Cancel</button></div></Panel></>;
}
