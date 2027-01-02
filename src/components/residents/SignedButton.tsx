import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { red, soft } from "@/components/content/bits";
import { useOnboardingPowers } from "@/components/residents/OnboardingPanel";
import { clientSigned } from "@/lib/plans";

/** Turns someone we only planned for into a client, and starts their onboarding. */
export default function SignedButton({ id, name, onDone }: { id: string; name: string; onDone: () => void }) {
  const { canRun } = useOnboardingPowers(), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  if (!canRun) return null;
  const go = async () => { setBusy(true); try { await clientSigned(id); toast.success("Onboarding has started."); setOpen(false); onDone(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  return <><button type="button" onClick={() => setOpen(true)} className="ctl ctl-solid eyebrow focus-ring px-4 py-2">They signed</button>
    <Panel title={`${name} signed?`} open={open} onClose={() => setOpen(false)}><div className="grid gap-4"><p className="text-base">They become a client and their onboarding list starts. Their plans, ideas and shoot days stay as they are.</p><button type="button" disabled={busy} onClick={() => void go()} className={red}>Yes, they signed</button><button type="button" onClick={() => setOpen(false)} className={soft}>Not yet</button></div></Panel></>;
}
