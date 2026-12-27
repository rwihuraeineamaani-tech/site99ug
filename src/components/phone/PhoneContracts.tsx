import { useState } from "react";
import { ScanLine } from "lucide-react";
import AttachFile from "@/components/system/AttachFile";
import { contractState, type PhoneContract } from "@/lib/phoneContracts";
import { PhoneButton, PhoneChips, PhoneEmpty, PhoneHeading, PhoneList, PhoneRow, PhoneTag, ugx } from "./kit";
import PhoneSheet from "./PhoneSheet";
import { niceDate } from "@/lib/legal";

type Filter = "all" | "live" | "founder" | "nocopy" | "ending" | "ended";

export default function PhoneContracts<C extends PhoneContract>({
  rows, owed, renewed, today, canWrite, canSeeMoney, onScan, onNew, onOpen, onFile, onAttach, onRenew,
}: {
  rows: C[];
  owed: (c: C) => number;
  renewed: Set<string>;
  today: string;
  canWrite: boolean;
  canSeeMoney: boolean;
  /** Opens the scanner first, then the form. */
  onScan: () => void;
  onNew: () => void;
  onOpen: (c: C) => void;
  onFile: (c: C) => void;
  onAttach: (c: C, f: File) => Promise<unknown>;
  onRenew?: (c: C) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [pickedId, setPicked] = useState<string | null>(null);
  const all = rows.map((c) => ({ c, s: contractState(c, today, owed(c), renewed.has(c.id)) }));
  const test: Record<Filter, (x: (typeof all)[number]) => boolean> = {
    all: () => true, live: (x) => x.s.live, founder: (x) => x.s.founder, nocopy: (x) => x.s.noCopy, ending: (x) => x.s.ending, ended: (x) => x.s.ended,
  };
  const count = (f: Filter) => all.filter(test[f]).length;
  const shown = all.filter(test[filter]).sort((a, b) => Number(b.s.live) - Number(a.s.live) || (b.c.ends_on ?? "").localeCompare(a.c.ends_on ?? ""));
  const picked = all.find((x) => x.c.id === pickedId);
  const jobs = [
    ...all.filter(test.ending).map((x) => ({ x, t: `Renew ${x.c.party_name}`, s: x.s.left === 0 ? "It ends today" : `It ends in ${x.s.left} ${x.s.left === 1 ? "day" : "days"}` })),
    ...all.filter(test.nocopy).map((x) => ({ x, t: `Get the signed copy from ${x.c.party_name}`, s: "Nothing is on file" })),
  ];
  const tiles: [Filter, string, boolean][] = [["live", "Active", false], ["founder", "With a founder", false], ["nocopy", "Active, no signed copy", true], ["ending", "Ending in 30 days", true]];

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map(([f, label, red]) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className="surface focus-ring min-h-24 p-4 text-left">
            <span className={`display num block text-3xl ${red && count(f) ? "text-signal" : "text-ink"}`}>{count(f)}</span>
            <span className="mt-1 block text-sm font-medium text-ink-soft">{label}</span>
          </button>
        ))}
      </div>
      {canWrite && (
        <>
          <button type="button" onClick={onScan} className="hero-red has-99 small-99 focus-ring mt-3 flex w-full items-center gap-4 p-4 text-left">
            <span className="hero-chip grid h-12 w-12 shrink-0 place-items-center"><ScanLine className="h-6 w-6" aria-hidden /></span>
            <span><strong className="block text-lg font-extrabold leading-tight">Scan a contract</strong><span className="text-sm">Take a photo and it becomes a PDF</span></span>
          </button>
          <PhoneButton className="mt-2.5 w-full" onClick={onNew}>Upload or write a contract</PhoneButton>
        </>
      )}
      {!!jobs.length && (
        <>
          <PhoneHeading>Needs you</PhoneHeading>
          <PhoneList>{jobs.map((j) => <PhoneRow key={j.t + j.x.c.id} title={j.t} sub={j.s} onClick={() => setPicked(j.x.c.id)} />)}</PhoneList>
        </>
      )}
      <div className="mt-5">
        <PhoneChips<Filter>
          label="Show"
          value={filter}
          onChange={setFilter}
          options={([["all", "All"], ["live", "Active"], ["nocopy", "No signed copy"], ["ending", "Ending soon"], ["founder", "With a founder"], ["ended", "Ended"]] as [Filter, string][]).map(([value, l]) => ({ value, label: `${l} ${count(value)}` }))}
        />
      </div>
      <div className="mt-2">
        {shown.length ? (
          <PhoneList>
            {shown.map(({ c, s }) => (
              <PhoneRow
                key={c.source + c.id}
                title={c.party_name}
                sub={`${c.title}${c.ends_on ? `, ${s.left !== null && s.left < 0 ? "ended" : "ends"} ${niceDate(c.ends_on)}` : ""}.${c.file_path ? "" : " No signed copy"}`}
                value={canSeeMoney ? (c.value_ugx ? ugx(c.value_ugx) : "Not set") : undefined}
                tag={<PhoneTag tone={s.tag.tone}>{s.tag.text}</PhoneTag>}
                onClick={() => setPicked(c.id)}
              />
            ))}
          </PhoneList>
        ) : (
          <PhoneEmpty>No contracts here.</PhoneEmpty>
        )}
      </div>

      <PhoneSheet open={!!picked} onClose={() => setPicked(null)} title={picked?.c.party_name ?? ""} sub={picked?.c.title}>
        {picked && (
          <>
            <dl className="surface-sunken grid gap-3 rounded-lg p-4 text-base">
              {[
                ["Runs", `${niceDate(picked.c.starts_on)} to ${niceDate(picked.c.ends_on)}`],
                ...(canSeeMoney ? [["Worth", picked.c.value_ugx ? `UGX ${ugx(picked.c.value_ugx)}` : "Not set"], ["Still owed", owed(picked.c) ? `UGX ${ugx(owed(picked.c))}` : "Nothing"]] : []),
                ["Signed copy", picked.c.file_path ? "On file" : "Missing"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-ink-soft">{k}</dt><dd className="text-right font-bold text-ink">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4 grid gap-2.5">
              {picked.c.source === "resident" && <PhoneButton look="ink" onClick={() => { const c = picked.c; setPicked(null); onOpen(c); }}>Open the full contract</PhoneButton>}
              {canWrite && (
                <AttachFile
                  text={picked.c.file_path ? "Replace the signed copy" : "Add the signed copy"}
                  title="Scan the signed copy"
                  kind="paper"
                  name={`signed contract ${picked.c.party_name}`}
                  onFile={(f) => onAttach(picked.c, f)}
                  className="min-h-12 rounded-lg text-base font-bold"
                />
              )}
              {picked.c.file_path && <PhoneButton onClick={() => onFile(picked.c)}>Open the file</PhoneButton>}
              {onRenew && canWrite && picked.s.ending && picked.c.source === "resident" && <PhoneButton onClick={() => { onRenew(picked.c); setPicked(null); }}>Start the renewal</PhoneButton>}
            </div>
          </>
        )}
      </PhoneSheet>
    </div>
  );
}
