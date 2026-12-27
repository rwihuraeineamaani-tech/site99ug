import { useState } from "react";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { SALES_STAGES, STAGE_LABEL, isFollowupLate, weightedValue, type Opportunity, type SalesActivity, type SalesOffer, type SalesStage } from "@/lib/sales";
import { dealAdvice, daysLate, kampalaInput, waNumber } from "@/lib/phoneDeals";
import { PhoneButton, PhoneChips, PhoneEmpty, PhoneHeading, PhoneHero, PhoneList, PhoneRow, PhoneTag, ugx } from "./kit";
import PhoneSheet from "./PhoneSheet";

const STEPS = SALES_STAGES.slice(0, 6);
const worth = (o: Opportunity) => (o.value_ugx ? ugx(o.value_ugx) : "No price");
const field = "field mt-1 min-h-12 text-base";

function Steps({ stage, white }: { stage: SalesStage; white?: boolean }) {
  const at = stage === "won" ? 6 : STEPS.indexOf(stage as (typeof STEPS)[number]) + 1;
  return (
    <div aria-hidden className="mt-3 grid grid-cols-6 gap-1">
      {STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full ${i < at ? (white ? "bg-white" : "bg-signal") : white ? "bg-white/25" : "bg-paper-sunken"}`} />)}
    </div>
  );
}
const LateTag = ({ o }: { o: Opportunity }) => {
  const n = daysLate(o.next_action_at);
  return n > 0 ? <PhoneTag tone="late">Late {n} {n === 1 ? "day" : "days"}</PhoneTag> : isFollowupLate(o.next_action_at) ? <PhoneTag tone="late">Due today</PhoneTag> : <PhoneTag>{new Date(o.next_action_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" })}</PhoneTag>;
};

export type CallLog = { what: string; next: string; at: string };

export default function PhoneDeals({
  rows, offers, activities, selected, ownerName, onSelect, onAdd, onLog, onStage, onOffer, onContact, onOnboard, more,
}: {
  rows: Opportunity[];
  offers: SalesOffer[];
  activities: SalesActivity[];
  selected: Opportunity | null;
  ownerName: (id: string) => string;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
  onLog: (o: Opportunity, log: CallLog) => Promise<boolean>;
  onStage: (o: Opportunity, stage: SalesStage, reason?: string) => Promise<boolean>;
  onOffer: (o: Opportunity) => void;
  onContact: (o: Opportunity, c: { contact_name: string; contact_phone: string; contact_email: string }) => Promise<boolean>;
  onOnboard: (id: string) => void;
  more: { label: string; hint: string; go: () => void }[];
}) {
  const [filter, setFilter] = useState<string>("all");
  const [sheet, setSheet] = useState<{ kind: "log" | "stage" | "lost" | "contact"; o: Opportunity } | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const open = rows.filter((o) => o.status === "open");
  const late = open.filter((o) => isFollowupLate(o.next_action_at));
  const show = (kind: "log" | "stage" | "lost" | "contact", o: Opportunity) => {
    setF(kind === "log" ? { what: "", next: o.next_action, at: kampalaInput(new Date(Date.now() + 2 * 864e5)) } : kind === "contact" ? { contact_name: o.contact_name ?? "", contact_phone: o.contact_phone ?? "", contact_email: o.contact_email ?? "" } : {});
    setSheet({ kind, o });
  };
  const run = async (fn: () => Promise<boolean>) => { setBusy(true); try { if (await fn()) setSheet(null); } finally { setBusy(false); } };
  const input = (k: string, label: string, type = "text") => (
    <label className="block text-sm font-semibold text-ink-soft">{label}<input type={type} className={field} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  );

  const sheets = sheet && (
    <PhoneSheet open onClose={() => setSheet(null)} title={{ log: "Log a call", stage: "Move this deal", lost: "Why was it lost?", contact: "Contact details" }[sheet.kind]} sub={sheet.o.organisation_name}>
      {sheet.kind === "log" && (
        <div className="grid gap-4">
          <label className="block text-sm font-semibold text-ink-soft">What happened<textarea rows={3} className={field} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></label>
          {input("next", "Next step")}
          {input("at", "When", "datetime-local")}
          <PhoneButton look="red" disabled={busy} onClick={() => {
            if (!f.what.trim()) return toast.error("Say what happened.");
            if (!f.next.trim() || !f.at) return toast.error("Add the next step and when.");
            run(() => onLog(sheet.o, { what: f.what.trim(), next: f.next.trim(), at: f.at }));
          }}>{busy ? "Saving…" : "Save"}</PhoneButton>
        </div>
      )}
      {sheet.kind === "stage" && (
        <div className="grid gap-2">
          {STEPS.filter((s) => s !== sheet.o.stage).map((s) => <PhoneButton key={s} disabled={busy} onClick={() => run(() => onStage(sheet.o, s))}>{STAGE_LABEL[s]}</PhoneButton>)}
        </div>
      )}
      {sheet.kind === "lost" && (
        <div className="grid gap-4">
          <label className="block text-sm font-semibold text-ink-soft">Reason<textarea rows={3} className={field} value={f.reason ?? ""} onChange={(e) => setF({ reason: e.target.value })} /></label>
          <PhoneButton look="red" disabled={busy} onClick={() => (f.reason?.trim() ? run(() => onStage(sheet.o, "lost", f.reason.trim())) : toast.error("Add the reason."))}>Mark lost</PhoneButton>
        </div>
      )}
      {sheet.kind === "contact" && (
        <div className="grid gap-4">
          {input("contact_name", "Name")}{input("contact_phone", "Phone", "tel")}{input("contact_email", "Email", "email")}
          <PhoneButton look="red" disabled={busy} onClick={() => run(() => onContact(sheet.o, { contact_name: f.contact_name.trim(), contact_phone: f.contact_phone.trim(), contact_email: f.contact_email.trim() }))}>{busy ? "Saving…" : "Save"}</PhoneButton>
        </div>
      )}
    </PhoneSheet>
  );

  if (selected) {
    const o = selected, mine = offers.filter((x) => x.opportunity_id === o.id), acts = activities.filter((a) => a.opportunity_id === o.id), advice = dealAdvice(o, mine, acts), wa = waNumber(o.contact_phone);
    const link = "focus-ring flex min-h-12 items-center justify-center gap-2 rounded-lg border border-rule-strong bg-paper-raised text-base font-bold text-ink";
    return (
      <div>
        <button type="button" onClick={() => onSelect(null)} className="focus-ring mb-2 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-ink"><ArrowLeft className="h-5 w-5" aria-hidden /> All deals</button>
        <section className="hero-ink p-5">
          <h2 className="display text-2xl">{o.organisation_name}</h2>
          <p className="text-sm opacity-80">{o.service || o.journey.replace("_", " ")}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div><dt className="text-sm opacity-80">Worth</dt><dd className="num text-lg font-bold">{o.value_ugx ? `UGX ${ugx(o.value_ugx)}` : "No price"}</dd></div>
            <div><dt className="text-sm opacity-80">Chance to close</dt><dd className="num text-lg font-bold">{o.probability}%</dd></div>
          </dl>
          <Steps stage={o.stage} white />
          <p className="mt-2 text-sm font-semibold">{STAGE_LABEL[o.stage]}</p>
        </section>
        {o.status === "open" && (
          <section className="surface mt-3 p-4">
            <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-ink-soft">Next step</p><LateTag o={o} /></div>
            <p className="mt-1 text-lg font-bold text-ink">{o.next_action}</p>
            <p className="text-sm text-ink-soft">Owned by {ownerName(o.owner_user_id)}</p>
            <PhoneButton look="ink" className="mt-3 w-full" onClick={() => show("log", o)}>Log a call</PhoneButton>
          </section>
        )}
        <section className="surface mt-3 p-4">
          <p className="text-base font-bold text-ink">{o.contact_name || "No contact name"}</p>
          <p className="text-sm text-ink-soft">{[o.contact_phone, o.contact_email].filter(Boolean).join(", ") || "No phone or email recorded"}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {o.contact_phone && <a className={link} href={`tel:${o.contact_phone.replace(/[^\d+]/g, "")}`}><Phone className="h-4 w-4" aria-hidden /> Call</a>}
            {wa && <a className={link} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp</a>}
            {o.contact_email && <a className={link} href={`mailto:${o.contact_email}`}><Mail className="h-4 w-4" aria-hidden /> Email</a>}
            <PhoneButton onClick={() => show("contact", o)}>{o.contact_phone || o.contact_email ? "Edit" : "Add a contact"}</PhoneButton>
          </div>
        </section>
        {!!advice.length && o.status === "open" && (
          <>
            <PhoneHeading>Fix these to win it</PhoneHeading>
            <ul className="surface divide-y divide-rule px-4">{advice.map((t) => <li key={t} className="flex gap-3 py-3.5 text-base text-ink"><span aria-hidden className="round mt-2 h-2 w-2 shrink-0 rounded-full bg-signal" />{t}</li>)}</ul>
          </>
        )}
        <PhoneHeading>What you can do</PhoneHeading>
        <PhoneList>
          {o.status === "open" && <PhoneRow title="Move to another step" sub={`Now at ${STAGE_LABEL[o.stage]}`} onClick={() => show("stage", o)} />}
          <PhoneRow title="Make an offer" sub={mine.length ? `${mine.length} so far` : "None yet"} onClick={() => onOffer(o)} />
          {o.status === "open" && <PhoneRow title="Mark won" onClick={() => window.confirm(`Mark ${o.organisation_name} as won?`) && onStage(o, "won")} />}
          {o.status === "open" && <PhoneRow title="Mark lost" onClick={() => show("lost", o)} />}
          {o.status === "won" && !o.converted_resident_id && !o.resident_id && <PhoneRow title="Start client onboarding" onClick={() => onOnboard(o.id)} />}
        </PhoneList>
        <PhoneHeading>What has happened</PhoneHeading>
        {acts.length ? <ol className="surface divide-y divide-rule px-4">{acts.slice(0, 12).map((a) => <li key={a.id} className="py-3"><p className="text-base font-semibold text-ink">{a.summary}</p>{a.detail && <p className="text-sm text-ink-soft">{a.detail}</p>}<p className="text-sm text-ink-soft">{new Date(a.occurred_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Kampala" })}</p></li>)}</ol> : <PhoneEmpty>Nothing recorded yet.</PhoneEmpty>}
        {sheets}
      </div>
    );
  }

  const list = filter === "all" ? open : filter === "late" ? late : filter === "noprice" ? open.filter((o) => !offers.some((x) => x.opportunity_id === o.id)) : filter === "closed" ? rows.filter((o) => o.status !== "open") : open.filter((o) => o.stage === filter);
  const n = (k: string) => open.filter((o) => o.stage === k).length;
  return (
    <div>
      <PhoneHero label="Open deals, worth" value={`UGX ${ugx(open.reduce((s, o) => s + o.value_ugx, 0))}`} facts={[{ label: "Likely to come in", value: ugx(open.reduce((s, o) => s + weightedValue(o), 0)) }, { label: "Next step is late", value: `${late.length} of ${open.length}` }]} />
      <div className="mt-3">
        <PhoneChips label="Show" value={filter} onChange={setFilter} options={[{ value: "all", label: `All ${open.length}` }, { value: "late", label: `Late ${late.length}` }, { value: "noprice", label: `No offer yet ${open.filter((o) => !offers.some((x) => x.opportunity_id === o.id)).length}` }, ...STEPS.filter(n).map((s) => ({ value: s as string, label: `${STAGE_LABEL[s]} ${n(s)}` })), { value: "closed", label: "Won and lost" }]} />
      </div>
      <ul className="mt-2 grid gap-2.5">
        {[...list].sort((a, b) => a.next_action_at.localeCompare(b.next_action_at)).map((o) => (
          <li key={o.id} className="surface p-4">
            <button type="button" onClick={() => onSelect(o.id)} className="focus-ring block w-full text-left">
              <span className="flex items-start justify-between gap-3"><span className="text-lg font-bold leading-tight text-ink">{o.organisation_name}</span><span className="num shrink-0 text-lg font-bold text-ink">{worth(o)}</span></span>
              <span className="mt-0.5 block text-sm text-ink-soft">{[o.service, o.contact_name].filter(Boolean).join(", ") || o.journey.replace("_", " ")}</span>
              <Steps stage={o.stage} />
              <span className="mt-1.5 flex justify-between text-sm font-medium text-ink-soft"><span>{STAGE_LABEL[o.stage]}</span><span className="num">{o.probability}% chance</span></span>
              {o.status === "open" && <span className="mt-2 flex items-center justify-between gap-3"><span className="min-w-0 text-base font-medium text-ink">Next: {o.next_action}</span><span className="shrink-0"><LateTag o={o} /></span></span>}
            </button>
            {o.status === "open" && <div className="mt-3 grid grid-cols-2 gap-2"><PhoneButton look="soft" onClick={() => show("log", o)}>Log a call</PhoneButton>{o.contact_phone || o.contact_email ? <PhoneButton look="ink" onClick={() => onSelect(o.id)}>Open</PhoneButton> : <PhoneButton look="ink" onClick={() => show("contact", o)}>Add a contact</PhoneButton>}</div>}
          </li>
        ))}
      </ul>
      {!list.length && <PhoneEmpty>No deals here.</PhoneEmpty>}
      <PhoneButton look="red" className="mt-3 w-full" onClick={onAdd}>Add a deal</PhoneButton>
      <PhoneHeading>More in Sales</PhoneHeading>
      <PhoneList>{more.map((m) => <PhoneRow key={m.label} title={m.label} sub={m.hint} onClick={m.go} />)}</PhoneList>
      {sheets}
    </div>
  );
}
