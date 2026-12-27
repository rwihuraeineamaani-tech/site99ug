import { CONTENT_APPROVALS_ENABLED } from "@/lib/approvals";
import { useEffect, useMemo, useState } from "react";
import { PostedDayFix } from "@/components/content/PostedDayFix";
import { buildMetrics, filledCount, flatForAi, toByPlatform, unsplitLegacy, type ByPlatform } from "@/lib/contentMetrics";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { useIsMobile } from "@/hooks/use-mobile";
import { MoreFilters } from "@/components/system/FilterBar";
import { PhonePipeline } from "@/components/phone/PhonePages";
import {
  PageHeader,
  SectionHeading,
  StatusChip,
  DataTable,
  FilterBar,
  SearchInput,
  SelectFilter,
  Segmented,
  type Column,
} from "@/components/system";
import { toneFor, TONE_SOFT, TONE_SOLID, TONE_TEXT } from "@/components/system/StatusChip";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Lock, ExternalLink, Ban } from "lucide-react";

import { useMyAssignments } from "@/hooks/useMyAssignments";
import AiRecommendations from "@/components/content/AiRecommendations";
import VideoPanel from "@/components/content/VideoPanel";
import PostExtrasEditor from "@/components/content/PostExtrasEditor";
import { useMyRoles } from "@/hooks/useMyRoles";
import {
  STAGES,
  STAGE_NOTE,
  CREW_ROLES,
  PLATFORMS,
  POST_WINDOWS,
  postWindowLabel,
  METRIC_FIELDS,
  metricFieldsFor,
  refCode,
  type Stage,
} from "@/lib/contentFlow";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export { STAGES, refCode };
export type { Stage };

const TYPES = [
  "Vertical short-form video",
  "Long-form video",
  "Carousel",
  "Poster",
  "Photo set",
  "Campaign",
  "Strategy",
];

/** Per-platform record of where a post went and in which traffic window. */
export type PostedSlots = Record<string, { url: string; windows: string[] }>;

export type ContentItem = {
  id: string;
  ref_no: number;
  added_by: string | null;
  added_on: string;
  resident_id: string | null;
  project_id: string | null;
  title: string;
  content_type: string;
  stage: string;
  lead: string | null;
  shooter: string | null;
  editor: string | null;
  planned_at: string | null;
  link: string | null;
  notes: string | null;
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  crew_notes: string | null;
  shoot_at: string | null;
  edit_file_url: string | null;
  edit_remarks: string | null;
  sent_direct: boolean;
  editor_done_at: string | null;
  founder_approved_at: string | null;
  platforms: string[] | null;
  caption_suggestions: string | null;
  posted_links: string[] | null;
  posted_slots: PostedSlots | null;
  posted_from: string | null;
  posted_to: string | null;
  posted_at: string | null;
  metrics: Record<string, unknown> | null;
  metrics_due_at: string | null;
  metrics_filled_at: string | null;
  cancelled_at?: string | null;
  cancelled_reason?: string | null;
};

type CrewRow = { id: string; content_id: string; role: string; user_id: string | null; note: string | null; sort: number };
type ResidentRow = {
  id: string;
  name: string;
  territory: string | null;
  contact_user_id: string | null;
  handler_user_id: string | null;
};
type ProjectRow = { id: string; title: string; client: string };
type Member = { user_id: string; name: string; title: string | null };

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";

/** Post links are stored one per platform as "Platform: url". */
const parsePostedLinks = (rows: string[] | null): Record<string, string> => {
  const out: Record<string, string> = {};
  (rows ?? []).forEach((row) => {
    const at = row.indexOf(": ");
    if (at > 0) out[row.slice(0, at)] = row.slice(at + 2).trim();
    else out[""] = row.trim();
  });
  return out;
};
const postedLinkParts = (row: string) => {
  const at = row.indexOf(": ");
  return at > 0 ? { platform: row.slice(0, at), url: row.slice(at + 2).trim() } : { platform: "", url: row.trim() };
};

/** Platforms a video's numbers are filled for: the ones chosen at sign-off, else where it was posted. */
const metricPlatforms = (row: Pick<ContentItem, "platforms" | "posted_slots">): string[] => {
  const chosen = (row.platforms ?? []).filter(Boolean);
  if (chosen.length) return chosen;
  const posted = Object.keys((row.posted_slots ?? {}) as PostedSlots).filter(Boolean);
  return posted.length ? posted : ["All platforms"];
};

const externalUrl = (value: string | null) => {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

/** "Belongs to" is one picker over two record types: r:<id> for a resident, p:<id> for a project. */
const encodeOwner = (residentId: string | null, projectId: string | null) =>
  residentId ? `r:${residentId}` : projectId ? `p:${projectId}` : "";
const decodeOwner = (v: string) => ({
  resident_id: v.startsWith("r:") ? v.slice(2) : null,
  project_id: v.startsWith("p:") ? v.slice(2) : null,
});

const emptyNew = {
  title: "",
  owner: "",
  content_type: TYPES[0],
  link: "",
  notes: "",
};

const emptyDraft = {
  title: "",
  owner: "",
  content_type: TYPES[0],
  planned_at: "",
  link: "",
  notes: "",
};

const FOUNDER_ROLES = ["admin", "founder", "managing_director", "creative_director"] as const;

/** The + button opens the new idea form with ?new=1. */
const params0 = () => new URLSearchParams(location.search).get("new") === "1";

export default function ContentPipeline() {
  const phone = useIsMobile();
  const { canEditContent, isStaff, userId, has } = useMyRoles();
  const { isContact: amContact, isHandler: amHandler } = useMyAssignments();
  const navigate = useNavigate();
  const isFounder = has(...FOUNDER_ROLES);

  const [items, setItems] = useState<ContentItem[]>([]);
  const [residents, setResidents] = useState<ResidentRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [crewByItem, setCrewByItem] = useState<Record<string, CrewRow[]>>({});
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"board" | "list" | "archive">("board");
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState(() => new URLSearchParams(location.search).get("owner") ?? "all");
  const [type, setType] = useState("all");
  const [person, setPerson] = useState("all");
  const [stage, setStage] = useState("all");
  const [open, setOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [fresh, setFresh] = useState(emptyNew);
  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [shotOpen, setShotOpen] = useState(false);
  const [shotDays, setShotDays] = useState<{ id: string; label: string }[]>([]);
  const [shot, setShot] = useState({ day: "", title: "", type: "Vertical short-form video", notes: "", link: "" });
  const openShot = async () => {
    setShot({ day: "", title: "", type: "Vertical short-form video", notes: "", link: "" });
    setShotOpen(true);
    const [{ data: d }, { data: r }, { data: p }] = await Promise.all([
      supabase.from("shoot_days").select("id, shoot_date, resident_id, project_id, status").in("status", ["confirmed", "shooting", "done"]).order("shoot_date", { ascending: false }).limit(60),
      supabase.from("residents").select("id, name"),
      supabase.from("projects").select("id, title"),
    ]);
    const nm = (x: { resident_id: string | null; project_id: string | null }) =>
      (r ?? []).find((y) => y.id === x.resident_id)?.name ?? (p ?? []).find((y) => y.id === x.project_id)?.title ?? "—";
    setShotDays((d ?? []).map((x) => ({ id: x.id, label: `${x.shoot_date ?? "no date"}, ${nm(x)}` })));
  };
  const addShot = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("add_spontaneous_idea" as never, {
      _day_id: shot.day, _title: shot.title, _type: shot.type, _notes: shot.notes || null, _link: shot.link || null, _editor: null,
    } as never);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Shot idea added, it's now with editing");
    setShotOpen(false);
    load();
  };

  // step state inside the detail dialog
  const [crew, setCrew] = useState<CrewRow[]>([]);
  const [crewNotes, setCrewNotes] = useState("");
  const [otherRoleName, setOtherRoleName] = useState("");
  const [addingOther, setAddingOther] = useState(false);
  const [shootAt, setShootAt] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [hasVideo, setHasVideo] = useState(false);
  const [sentDirect, setSentDirect] = useState(false);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [captions, setCaptions] = useState("");
  const [postLinks, setPostLinks] = useState<Record<string, string>>({});
  const [editRemarks, setEditRemarks] = useState("");
  const [postWindows, setPostWindows] = useState<Record<string, string[]>>({});
  const [postedDate, setPostedDate] = useState("");
  const [metrics, setMetrics] = useState<ByPlatform>({});
  const [metricTab, setMetricTab] = useState("");
  const [metricNote, setMetricNote] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: rows, error }, { data: cs }, { data: ps }, { data: tm }, { data: allCrew }] = await Promise.all([
      supabase.from("content_items").select("*").order("planned_at", { ascending: true, nullsFirst: false }),
      supabase.rpc("resident_options"),
      supabase.from("projects").select("id, title, client").order("display_order"),
      supabase.from("team_members").select("user_id, display_name, email, title"),
      supabase.from("content_crew").select("*"),
    ]);
    if (error) toast.error(error.message);
    setItems((rows as unknown as ContentItem[]) ?? []);
    setResidents((cs as unknown as ResidentRow[]) ?? []);
    setProjects((ps as ProjectRow[]) ?? []);
    const map: Record<string, string> = {};
    const list: Member[] = [];
    (tm ?? []).forEach((m: { user_id: string; display_name: string | null; email: string; title: string | null }) => {
      const name = m.display_name?.trim() || m.email.split("@")[0];
      map[m.user_id] = name;
      list.push({ user_id: m.user_id, name, title: m.title });
    });

    const byItem: Record<string, CrewRow[]> = {};
    ((allCrew as CrewRow[]) ?? []).forEach((c) => {
      (byItem[c.content_id] ??= []).push(c);
    });
    setCrewByItem(byItem);
    setAuthors(map);
    setMembers(list.sort((a, b) => a.name.localeCompare(b.name)));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const ownerLabel = (i: Pick<ContentItem, "resident_id" | "project_id">) => {
    if (i.resident_id) return residents.find((c) => c.id === i.resident_id)?.name ?? "Resident";
    if (i.project_id) {
      const p = projects.find((x) => x.id === i.project_id);
      return p ? `${p.title} (project)` : "Project";
    }
    return "—";
  };
  const authorName = (id: string | null) => (id ? authors[id] ?? "—" : "—");

  const residentOf = (i: ContentItem | null) =>
    i?.resident_id ? residents.find((r) => r.id === i.resident_id) ?? null : null;

  const ownerOptions = useMemo(
    () => [
      ...residents.map((r) => ({ value: `r:${r.id}`, label: r.name })),
      ...projects.map((p) => ({ value: `p:${p.id}`, label: `${p.title}, ${p.client} (project)` })),
    ],
    [residents, projects]
  );

  const people = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      [i.lead, i.shooter, i.editor].forEach((p) => p && set.add(p));
      const a = authorName(i.added_by);
      if (a !== "—") set.add(a);
    });
    return Array.from(set).sort();
  }, [items, authors]);

  const filtered = useMemo(
    () =>
      items.filter((i) => {
        const hay = `${refCode(i.ref_no)} ${i.title} ${i.notes ?? ""} ${ownerLabel(i)}`.toLowerCase();
        if (q && !hay.includes(q.toLowerCase())) return false;
        if (owner !== "all" && encodeOwner(i.resident_id, i.project_id) !== owner) return false;
        if (type !== "all" && i.content_type !== type) return false;
        if (stage !== "all" && i.stage !== stage) return false;
        if (person !== "all" && ![i.lead, i.shooter, i.editor, authorName(i.added_by)].includes(person)) return false;
        return true;
      }),
    [items, q, owner, type, stage, person, residents, projects, authors]
  );

  const unclaimed = useMemo(() => filtered.filter((i) => !i.resident_id && !i.project_id), [filtered]);

  const openEdit = async (row: ContentItem) => {
    setEditing(row);
    setDraft({
      title: row.title,
      owner: encodeOwner(row.resident_id, row.project_id),
      content_type: row.content_type,
      planned_at: (row as { scheduled_post_at?: string | null }).scheduled_post_at
        ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date((row as { scheduled_post_at?: string | null }).scheduled_post_at as string)).replace(" ", "T")
        : row.planned_at ? `${row.planned_at}T18:00` : "",
      link: row.link ?? "",
      notes: row.notes ?? "",
    });
    setCrewNotes(row.crew_notes ?? "");
    setShootAt(row.shoot_at ?? "");
    setHasVideo(false);
    setEditUrl(row.edit_file_url ?? "");
    setSentDirect(row.sent_direct ?? false);
    setPlatforms(row.platforms ?? []);
    setCaptions(row.caption_suggestions ?? "");
    setPostLinks(parsePostedLinks(row.posted_links));
    setEditRemarks(row.edit_remarks ?? "");
    const slots = (row.posted_slots ?? {}) as PostedSlots;
    if (Object.keys(slots).length > 0) {
      const links: Record<string, string> = {};
      const wins: Record<string, string[]> = {};
      Object.entries(slots).forEach(([p, v]) => {
        links[p] = v?.url ?? "";
        wins[p] = v?.windows ?? [];
      });
      setPostLinks(links);
      setPostWindows(wins);
    } else {
      setPostWindows({});
    }
    setPostedDate(row.posted_from ? row.posted_from.slice(0, 10) : new Date().toISOString().slice(0, 10));
    const m = (row.metrics ?? {}) as Record<string, unknown>;
    const mp = metricPlatforms(row);
    setMetrics(toByPlatform(m, mp));
    setMetricTab(mp[0] ?? "");
    setMetricNote(String(m.note ?? ""));
    setOpen(true);
    const { data } = await supabase.from("content_crew").select("*").eq("content_id", row.id).order("sort");
    setCrew((data as CrewRow[]) ?? []);
  };
  const starting = params0();
  useEffect(() => { if (starting) { setFresh(emptyNew); setNewOpen(true); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // To-dos, the calendar and Finished videos link to one post with ?ref=.
  const [params, setParams] = useSearchParams();
  const asked = params.get("ref");
  useEffect(() => {
    if (!asked || !items.length) return;
    const hit = items.find((x) => String(x.ref_no) === asked);
    if (hit) openEdit(hit);
    else toast.error("That post was not found, or is not yours to see.");
    setParams((p) => { p.delete("ref"); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, items]);

  const saveNew = async () => {
    if (!fresh.title.trim()) return toast.error("Give it a name first.");
    if (fresh.link.trim() && !externalUrl(fresh.link)) return toast.error("Enter a valid web link.");
    setBusy(true);
    const { data: me } = await supabase.auth.getUser();
    const { error } = await supabase.from("content_items").insert({
      title: fresh.title.trim(),
      ...decodeOwner(fresh.owner),
      content_type: fresh.content_type,
      stage: "Idea",
      link: externalUrl(fresh.link),
      notes: fresh.notes.trim() || null,
      added_by: me.user?.id ?? null,
      created_by: me.user?.id ?? null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Idea logged.");
    setNewOpen(false);
    setFresh(emptyNew);
    load();
  };

  const save = async () => {
    if (!draft.title.trim()) return toast.error("Give it a title first.");
    if (draft.link.trim() && !externalUrl(draft.link)) return toast.error("Enter a valid web link.");
    setBusy(true);
    const isLocked = !!editing && editing.stage !== "Idea";
    const scheduledAt = draft.planned_at ? `${draft.planned_at.slice(0, 16)}:00+03:00` : null;
    const when = { planned_at: draft.planned_at ? draft.planned_at.slice(0, 10) : null, scheduled_post_at: scheduledAt };
    const payload = isLocked
      ? { link: externalUrl(draft.link), notes: draft.notes.trim() || null, ...when }
      : {
          title: draft.title.trim(),
          ...decodeOwner(draft.owner),
          content_type: draft.content_type,
          link: externalUrl(draft.link),
          notes: draft.notes.trim() || null,
          ...when,
        };

    const { error } = await supabase.from("content_items").update(payload as never).eq("id", editing!.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Updated.");
    setOpen(false);
    load();
  };

  const remove = async () => {
    if (!editing) return;
    setBusy(true);
    const { error } = await supabase.from("content_items").delete().eq("id", editing.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Removed.");
    setOpen(false);
    load();
  };

  const cancelPost = async () => {
    if (!editing) return;
    const reason = window.prompt(`Cancel "${editing.title}"? Tell the client and team why.`);
    if (reason === null) return;
    if (!reason.trim()) return toast.error("A reason is needed to cancel a post.");
    setBusy(true);
    const { error } = await supabase.rpc("cancel_post", { _id: editing.id, _reason: reason });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Post cancelled. The client and Handler have been told.");
    setOpen(false);
    load();
  };
  const restorePost = async () => {
    if (!editing) return;
    setBusy(true);
    const { error } = await supabase.rpc("restore_post", { _id: editing.id });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Post restored.");
    setOpen(false);
    load();
  };

  const patch = async (id: string, values: Record<string, unknown>) => {
    if (values.stage === "Editing") {
      const cur = items.find((x) => x.id === id);
      if (
        cur &&
        ["Scheduled", "Shooting"].includes(cur.stage) &&
        !window.confirm("Moving this to Editing will also mark it as shot on its shoot day. Continue?")
      )
        return false;
    }
    const { error } = await supabase.from("content_items").update(values as never).eq("id", id);
    if (error) {
      toast.error(error.message);
      return false;
    }
    await load();
    return true;
  };

  /** Move a stage forward, optionally saving fields at the same time. */
  const advance = async (next: Stage, values: Record<string, unknown> = {}) => {
    if (!editing) return;
    setBusy(true);
    const ok = await patch(editing.id, { ...values, stage: next });
    setBusy(false);
    if (ok) {
      toast.success(`Moved to ${next}.`);
      setOpen(false);
    }
  };

  /* ---------- crew helpers ---------- */
  const addCrewSlot = async (role: string) => {
    if (!editing) return;
    const { data, error } = await supabase
      .from("content_crew")
      .insert({ content_id: editing.id, role, sort: crew.length })
      .select()
      .single();
    if (error) return toast.error(error.message);
    setCrew((c) => [...c, data as CrewRow]);
  };
  const setCrewPerson = async (id: string, user_id: string | null) => {
    setCrew((c) => c.map((r) => (r.id === id ? { ...r, user_id } : r)));
    const { error } = await supabase.from("content_crew").update({ user_id }).eq("id", id);
    if (error) toast.error(error.message);
  };
  const removeCrewSlot = async (id: string) => {
    setCrew((c) => c.filter((r) => r.id !== id));
    await supabase.from("content_crew").delete().eq("id", id);
  };

  const crewComplete = crew.length > 0 && crew.every((c) => c.user_id);

  /** Once an idea is approved its core details are frozen (also enforced in the database). */
  const locked = !isFounder || (!!editing && editing.stage !== "Idea");

  const ownerSelect = (value: string, onChange: (v: string) => void, className = field, disabled = false) => (
    <select className={className} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">No one yet, idea archive</option>
      <optgroup label="Residents">
        {residents.map((r) => (
          <option key={r.id} value={`r:${r.id}`}>
            {r.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="Projects">
        {projects.map((p) => (
          <option key={p.id} value={`p:${p.id}`}>
            {p.title}, {p.client}
          </option>
        ))}
      </optgroup>
    </select>
  );

  /* ---------- one-press next step, shown on the cards and rows ---------- */
  type Quick = { label: string; run?: () => void | Promise<void>; ghost?: boolean };

  /** Move one item forward without opening it. */
  const move = async (id: string, next: Stage, values: Record<string, unknown> = {}) => {
    setBusy(true);
    const ok = await patch(id, { ...values, stage: next });
    setBusy(false);
    if (ok) toast.success(`Moved to ${next}.`);
  };

  /** The buttons a signed-in person may press on a card at its current stage. */
  const quickFor = (i: ContentItem): Quick[] => {
    const r = i.resident_id ? residents.find((x) => x.id === i.resident_id) : null;
    const contact = (!!userId && r?.contact_user_id === userId) || amContact(i.resident_id);
    const handler = (!!userId && r?.handler_user_id === userId) || amHandler(i.resident_id);
    const rows = crewByItem[i.id] ?? [];
    const itemEditor = !!userId && rows.some((c) => c.user_id === userId && /edit/i.test(c.role));
    const onCrew = !!userId && rows.some((c) => c.user_id === userId);
    const crewFilled = rows.length > 0 && rows.every((c) => c.user_id);
    const openIt: Quick["run"] = undefined;

    switch (i.stage as Stage) {
      case "Idea":
        // Content approvals are paused, so the content team or contact moves ideas straight on.
        return isFounder
          ? [
              { label: CONTENT_APPROVALS_ENABLED ? "Approve" : "Move to crewing", run: () => move(i.id, crewFilled ? "Crewed" : "Approved") },
              { label: "Reject", run: () => move(i.id, "Rejected"), ghost: true },
            ]
          : !CONTENT_APPROVALS_ENABLED && (canEditContent || contact)
            ? [{ label: "Move to crewing", run: () => move(i.id, "Approved") }]
            : [];
      case "Approved":
        return isFounder || contact ? [{ label: "Fill the crew", run: openIt }] : [];
      case "Crewed":
      case "Scheduled":
        return canEditContent || onCrew
          ? [{ label: "Open shoot day", run: () => navigate("/app/shoots"), ghost: true }]
          : [];
      case "Shooting":
        return isFounder || contact || onCrew ? [{ label: "Shoot done", run: () => move(i.id, "Editing") }] : [];
      case "Editing":
        return isFounder || itemEditor || onCrew ? [{ label: "Add the cut", run: openIt }] : [];
      case "Review":
        return isFounder ? [{ label: "Review it", run: openIt }] : [];
      case "Handover":
        return isFounder || handler ? [{ label: "Add post links", run: openIt }] : [];
      case "Posted":
        return isFounder || handler ? [{ label: "Add the numbers", run: openIt }] : [];

      default:
        return [];
    }
  };

  /** Render the quick buttons for an item; falling back to opening the card. */
  const quickButtons = (i: ContentItem, className = "") => {
    const acts = quickFor(i);
    if (acts.length === 0) return null;
    return (
      <div className={`flex flex-wrap gap-1.5 ${className}`} onClick={(e) => e.stopPropagation()}>
        {acts.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={busy}
            onClick={() => (a.run ? a.run() : openEdit(i))}
            className={`press min-h-9 rounded-lg border px-3 py-1 text-[13px] font-bold focus-ring disabled:opacity-50 ${
              a.ghost
                ? "border-rule bg-paper-raised text-ink-soft hover:border-ink"
                : "border-signal bg-signal text-paper hover:opacity-90"
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>
    );
  };

  const columns: Column<ContentItem>[] = [
    {
      key: "ref",
      header: "Code",
      hideOnMobile: true,
      cell: (r) => (
        <span className="num text-xs text-ink-faint">
          {refCode(r.ref_no)}
          {(r as { spontaneous?: boolean }).spontaneous && <span className="ml-1 text-signal" title="Added on the shoot day">· on the day</span>}
        </span>
      ),
    },
    { key: "title", header: "Item", cell: (r) => <span className="font-medium">{r.title}</span> },
    { key: "owner", header: "Belongs to", hideOnMobile: true, cell: (r) => ownerLabel(r) },
    { key: "type", header: "Type", hideOnMobile: true, cell: (r) => r.content_type },
    {
      key: "reference",
      header: "Reference",
      hideOnMobile: true,
      cell: (r) => {
        const href = externalUrl(r.link);
        return href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1 text-signal hover:underline">
            Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : <span className="text-ink-faint">—</span>;
      },
    },
    { key: "stage", header: "Stage", cell: (r) => <StatusChip value={r.stage} /> },
    {
      key: "author",
      header: "Added by",
      hideOnMobile: true,
      cell: (r) => (
        <span className="text-ink-soft">
          {authorName(r.added_by)}
          <span className="num ml-2 text-[11px] text-ink-faint">{r.added_on}</span>
        </span>
      ),
    },
    {
      key: "planned",
      header: "Shoot / planned",
      align: "right",
      cell: (r) => <span className="num">{r.shoot_at ?? r.planned_at ?? "—"}</span>,
    },
    {
      key: "next",
      header: "Next step",
      align: "right",
      cell: (r) => quickButtons(r, "justify-end") ?? <span className="text-ink-faint">—</span>,
    },
  ];

  const archiveColumns: Column<ContentItem>[] = [
    {
      key: "ref",
      header: "Code",
      cell: (r) => <span className="num text-xs text-ink-faint">{refCode(r.ref_no)}</span>,
    },
    { key: "title", header: "Idea", cell: (r) => <span className="font-medium">{r.title}</span> },
    { key: "type", header: "Type", hideOnMobile: true, cell: (r) => r.content_type },
    {
      key: "reference",
      header: "Reference",
      cell: (r) => {
        const href = externalUrl(r.link);
        return href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1 text-signal hover:underline">
            Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : <span className="text-ink-faint">—</span>;
      },
    },
    {
      key: "author",
      header: "Added by",
      hideOnMobile: true,
      cell: (r) => (
        <span className="text-ink-soft">
          {authorName(r.added_by)}
          <span className="num ml-2 text-[11px] text-ink-faint">{r.added_on}</span>
        </span>
      ),
    },
    {
      key: "assign",
      header: "Attach to",
      align: "right",
      cell: (r) =>
        isFounder ? (
          <div onClick={(e) => e.stopPropagation()}>
            {ownerSelect(
              "",
              (v) => v && patch(r.id, decodeOwner(v)),
              "rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs press focus:border-signal focus-ring"
            )}
          </div>
        ) : (
          <span className="text-ink-faint">—</span>
        ),
    },
  ];

  /* ---------- who may act on the open item ---------- */
  const res = residentOf(editing);
  const isContact = (!!userId && res?.contact_user_id === userId) || amContact(editing?.resident_id ?? null);
  const isHandler = (!!userId && res?.handler_user_id === userId) || amHandler(editing?.resident_id ?? null);
  const isItemEditor = !!userId && crew.some((c) => c.user_id === userId && /edit/i.test(c.role));
  const isOnCrew = !!userId && crew.some((c) => c.user_id === userId);


  const stepPanel = () => {
    if (!editing) return null;
    const s = editing.stage as Stage;
    const box = "rounded-xl border border-rule bg-paper-sunken p-4";

    if (s === "Idea")
      return isFounder ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Approve this idea</div>
          <p className="mt-1 text-xs text-ink-soft">
            Choose the roles this shoot needs. You can already name people, or leave slots empty for the contact person
            to fill.
          </p>
          {crewEditor()}
          <label className="mt-3 block text-sm">
            <span className="eyebrow text-ink-faint">Notes for the crew</span>
            <textarea rows={2} className={field} value={crewNotes} onChange={(e) => setCrewNotes(e.target.value)} />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() => advance(crewComplete ? "Crewed" : "Approved", { crew_notes: crewNotes || null })}
            >
              Approve
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => advance("Rejected")}>
              Reject
            </Button>
          </div>
        </div>
      ) : (
        waiting("Waiting on the founders to approve this idea.")
      );

    if (s === "Approved")
      return isFounder || isContact ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Fill the production team</div>
          {editing.crew_notes && <p className="mt-1 text-xs text-ink-soft">“{editing.crew_notes}”</p>}
          {crewEditor()}
          <Button className="mt-3" disabled={busy || !crewComplete} onClick={() => advance("Crewed")}>
            {crewComplete ? "Crew is complete" : "Fill every role first"}
          </Button>
        </div>
      ) : (
        waiting("Waiting on the contact person to fill the production team.")
      );

    if (s === "Crewed")
      return (
        <div className={box}>
          <div className="eyebrow text-ink-faint">On a shoot day</div>
          <p className="mt-1 text-xs text-ink-soft">
            This idea is waiting on its client's shoot day. Management sets the date and the gear there, confirming the
            day schedules it.
          </p>
          <Link to="/app/shoots" className="mt-3 inline-block text-xs font-semibold text-signal focus-ring">
            Open shoot days
          </Link>
        </div>
      );

    if (s === "Scheduled")
      return (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Shoot day</div>
          <p className="mt-1 text-xs text-ink-soft">Shoot set for {editing.shoot_at ?? "—"}.</p>
          <Link to="/app/shoots" className="mt-3 inline-block text-xs font-semibold text-signal focus-ring">
            Open shoot days
          </Link>
        </div>
      );



    if (s === "Shooting")
      return isFounder || isContact || isOnCrew ? (

        <div className={box}>
          <div className="eyebrow text-ink-faint">On the shoot</div>
          <Button className="mt-3" disabled={busy} onClick={() => advance("Editing")}>
            Shoot done, send to post production
          </Button>
        </div>
      ) : (
        waiting("The shoot is under way.")
      );

    if (s === "Editing")
      return isFounder || isItemEditor || isOnCrew ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Post production</div>
          {editing.edit_remarks && (
            <div className="mt-2 rounded-lg border border-signal/40 bg-signal/5 p-3">
              <span className="eyebrow text-signal">Edit remarks</span>
              <p className="mt-1 whitespace-pre-wrap text-xs text-ink">{editing.edit_remarks}</p>
            </div>
          )}
          <VideoPanel itemId={editing.id} title={editing.title} postedAt={editing.posted_at} canUpload staff onHasVideo={setHasVideo} />
          <label className="mt-3 block text-sm">
            <span className="eyebrow text-ink-faint">Google Drive link to the cut</span>
            <input
              className={field}
              placeholder="https://drive.google.com/…"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
            />
          </label>
          <p className="mt-1 text-xs text-ink-soft">
            Upload the cut to Google Drive, set the link so anyone with it can view, then paste that link here.
          </p>
          <label className="mt-3 inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-signal"
              checked={sentDirect}
              onChange={(e) => setSentDirect(e.target.checked)}
            />
            I sent it directly instead
          </label>
          <Button
            className="mt-3 block"
            disabled={busy || (!editUrl && !sentDirect && !hasVideo)}
            onClick={() => advance("Review", { edit_file_url: editUrl || null, sent_direct: sentDirect })}
          >
            Forward for approval
          </Button>

        </div>
      ) : (
        waiting("With the editor.")
      );

    if (s === "Review")
      return isFounder ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Founder sign-off</div>
          {editing.edit_file_url ? (
            <a href={editing.edit_file_url} target="_blank" rel="noreferrer" className="mt-1 block text-sm text-signal">
              Open the cut
            </a>
          ) : (
            !hasVideo && <p className="mt-1 text-xs text-ink-soft">The editor sent it directly.</p>
          )}
          <VideoPanel itemId={editing.id} title={editing.title} postedAt={editing.posted_at} staff onHasVideo={setHasVideo} />
          <div className="mt-3">
            <span className="eyebrow text-ink-faint">Platforms to post on</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const on = platforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatforms((cur) => (on ? cur.filter((x) => x !== p) : [...cur, p]))}
                    className={`tab-btn focus-ring ${on ? "hero-ink" : ""}`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="mt-3 block text-sm">
            <span className="eyebrow text-ink-faint">Suggested captions</span>
            <textarea rows={3} className={field} value={captions} onChange={(e) => setCaptions(e.target.value)} />
          </label>
          <PostExtrasEditor item={editing as never} />
          <label className="mt-3 block text-sm">
            <span className="eyebrow text-ink-faint">Edit remarks, what needs changing</span>
            <textarea
              rows={3}
              className={field}
              placeholder="Trim the intro, fix the colour on the second shot…"
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              disabled={busy || platforms.length === 0}
              onClick={() =>
                advance("Handover", {
                  platforms,
                  caption_suggestions: captions || null,
                  edit_remarks: editRemarks.trim() || null,
                })
              }
            >
              Approve, hand to the handler
            </Button>
            <Button
              variant="outline"
              disabled={busy || !editRemarks.trim()}
              onClick={() => advance("Editing", { edit_remarks: editRemarks.trim() })}
            >
              Send back to editing
            </Button>
          </div>
          {!editRemarks.trim() && (
            <p className="mt-1.5 text-xs text-ink-soft">Write the remarks first to send it back to the editor.</p>
          )}
        </div>
      ) : (
        waiting("Waiting on founder sign-off.")
      );

    /** Every platform that has a link must also carry a window, and at least one platform must be filled. */
    const donePlatforms = (editing.platforms ?? []).filter((p) => (postLinks[p] ?? "").trim());
    const postedReady =
      donePlatforms.length > 0 && donePlatforms.every((p) => (postWindows[p] ?? []).length > 0);

    const postedPayload = () => {
      const slots: PostedSlots = {};
      donePlatforms.forEach((p) => {
        slots[p] = { url: postLinks[p].trim(), windows: postWindows[p] ?? [] };
      });
      const chosen = POST_WINDOWS.filter((w) => donePlatforms.some((p) => (postWindows[p] ?? []).includes(w.key)));
      const at = (hour: number) => {
        const d = new Date(`${postedDate}T00:00:00`);
        d.setHours(hour);
        return d.toISOString();
      };
      return {
        posted_slots: slots,
        posted_links: donePlatforms.map((p) => `${p}: ${postLinks[p].trim()}`),
        posted_from: at(Math.min(...chosen.map((w) => w.from))),
        posted_to: at(Math.max(...chosen.map((w) => w.to))),
      };
    };

    if (s === "Handover")
      return isFounder || isHandler ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Post it</div>
          <p className="mt-1 text-xs text-ink-soft">Platforms: {(editing.platforms ?? []).join(", ") || "—"}</p>
          {editing.caption_suggestions && (
            <p className="mt-2 whitespace-pre-wrap rounded-lg bg-paper-raised p-3 text-xs text-ink-soft">
              {editing.caption_suggestions}
            </p>
          )}
          <PostExtrasEditor item={editing as never} />
          <Link to={`/app/post/${editing.id}`} className="mt-2 inline-block text-xs text-signal">Open the ready to post sheet</Link>
          <label className="mt-3 block text-sm sm:w-56">
            <span className="eyebrow text-ink-faint">Day it went out</span>
            <input type="date" className={field} value={postedDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setPostedDate(e.target.value)} />
            <span className="mt-1 block text-[11px] text-ink-faint">Pick the real day it went live, not today, if it was posted earlier.</span>
          </label>
          <div className="mt-3">
            <span className="eyebrow text-ink-faint">Link and traffic window for each platform</span>
            <div className="mt-1.5 space-y-3">
              {(editing.platforms ?? []).map((p) => {
                const wins = postWindows[p] ?? [];
                return (
                  <div key={p} className="rounded-xl border border-rule p-3">
                    <div className="grid gap-1 sm:grid-cols-[7rem,1fr] sm:items-center sm:gap-3">
                      <span className="text-sm font-semibold text-ink">{p}</span>
                      <input
                        className={`${field} mt-0`}
                        placeholder={`https://… (${p})`}
                        value={postLinks[p] ?? ""}
                        onChange={(e) => setPostLinks({ ...postLinks, [p]: e.target.value })}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {POST_WINDOWS.map((w) => {
                        const on = wins.includes(w.key);
                        return (
                          <button
                            key={w.key}
                            type="button"
                            title={w.range}
                            onClick={() =>
                              setPostWindows({
                                ...postWindows,
                                [p]: on ? wins.filter((x) => x !== w.key) : [...wins, w.key],
                              })
                            }
                            className={`tab-btn focus-ring ${on ? "hero-ink" : ""}`}
                          >
                            {w.label} · {w.range}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {(editing.platforms ?? []).length === 0 && (
                <p className="text-xs text-ink-soft">No platforms were chosen at sign-off.</p>
              )}
            </div>
          </div>
          <Button
            className="mt-3"
            disabled={busy || !postedDate || !postedReady}
            onClick={() => advance("Posted", postedPayload())}
          >
            Posted
          </Button>
          {!postedReady && (
            <p className="mt-1.5 text-xs text-ink-soft">
              Add a link and pick at least one traffic window for every platform you posted on.
            </p>
          )}
        </div>
      ) : (
        waiting("With the handler to post.")
      );

    if (s === "Posted" || s === "Archived") {
      const archived = s === "Archived";
      const due = editing.metrics_due_at;
      const ready = !!due && due <= new Date().toISOString().slice(0, 10);
      if (!(isFounder || isHandler)) return waiting(`Live. Numbers due ${due ?? "—"}.`);
      return (
        <div className={box}>
          <div className="eyebrow text-ink-faint">{archived ? "Performance, you can update these any time" : `Performance, due ${due ?? "not set"}`}</div>
          {!archived && !ready && <p className="mt-1 text-xs text-ink-soft">You can fill these in early if you already have them.</p>}
          <PostedDayFix
            id={editing.id}
            postedAt={editing.posted_at}
            onSaved={(at, dueDay) => {
              setEditing({ ...editing, posted_at: at, metrics_due_at: dueDay });
              load();
            }}
          />
          {(() => {
            const plats = metricPlatforms(editing);
            const tab = plats.includes(metricTab) ? metricTab : plats[0];
            const legacy = unsplitLegacy(editing.metrics, plats);
            const cur = metrics[tab] ?? {};
            const fields = metricFieldsFor(editing.content_type);
            return (
              <div className="mt-3">
                <span className="eyebrow text-ink-faint">{plats.length > 1 ? `Numbers on ${tab}` : "Numbers"}</span>
                {plats.length > 1 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="tablist" aria-label="Platform">
                    {plats.map((p) => {
                      const n = filledCount(metrics[p], fields);
                      const on = p === tab;
                      return (
                        <button
                          key={p}
                          type="button"
                          role="tab"
                          aria-selected={on}
                          onClick={() => setMetricTab(p)}
                          className={`tab-btn focus-ring ${on ? "hero-ink" : ""}`}
                        >
                          {p} <span className={on ? "opacity-80" : "text-ink-faint"}>{n}/{fields.length}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {Object.keys(legacy).length > 0 && (
                  <p className="mt-2 rounded-lg border border-rule bg-paper-sunken px-3 py-2 text-xs text-ink-soft">
                    Saved earlier for all platforms together:{" "}
                    {Object.entries(legacy)
                      .map(([k, v]) => `${METRIC_FIELDS.find((f) => f.key === k)?.label ?? k} ${v}`)
                      .join(", ")}
                    . Put each platform's own numbers in below.
                  </p>
                )}
                <div className="mt-2 grid gap-3 sm:grid-cols-3">
                  {fields.map((m) => (
                    <label key={m.key} className="text-sm">
                      <span className="eyebrow text-ink-faint">{m.label}</span>
                      <input
                        className={field}
                        inputMode={m.key === "avg_watch_time" ? "text" : "decimal"}
                        value={cur[m.key] ?? ""}
                        onChange={(e) => setMetrics({ ...metrics, [tab]: { ...cur, [m.key]: e.target.value } })}
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })()}
          <label className="mt-3 block text-sm">
            <span className="eyebrow text-ink-faint">Why did it perform, or not?</span>
            <textarea rows={3} className={field} value={metricNote} onChange={(e) => setMetricNote(e.target.value)} />
          </label>
          <Button
            className="mt-3"
            disabled={busy || !metricNote.trim()}
            onClick={async () => {
              const values = { metrics: buildMetrics(metrics, metricNote), metrics_filled_at: new Date().toISOString() };
              if (!archived) return advance("Archived", values);
              setBusy(true);
              const ok = await patch(editing.id, values);
              setBusy(false);
              if (ok) { toast.success("Numbers updated."); load(); }
            }}
          >
            {archived ? "Update numbers" : "Save numbers & archive"}
          </Button>
          <AiRecommendations
            title={editing.title}
            platforms={editing.platforms}
            postedWhen={editing.posted_at}
            metrics={flatForAi(metrics, metricFieldsFor(editing.content_type))}
            note={metricNote}
          />
        </div>
      );
    }

    if (s === "Rejected")
      return isFounder ? (
        <div className={box}>
          <div className="eyebrow text-ink-faint">Rejected</div>
          <Button className="mt-3" variant="outline" disabled={busy} onClick={() => advance("Idea")}>
            Put it back as an idea
          </Button>
        </div>
      ) : (
        waiting("This idea is not going ahead.")
      );

    return waiting("Everything on this item is recorded.");
  };

  const waiting = (text: string) => (
    <div className="rounded-xl border border-rule bg-paper-sunken p-4 text-xs text-ink-soft flex items-center gap-2">
      <Lock className="h-3.5 w-3.5 shrink-0" />
      {text}
    </div>
  );

  const PRODUCTION_TITLE = /(creativ|content|product|shoot|photo|video|camera|edit|strateg|direct)/i;
  const productionMembers = members.filter((m) => PRODUCTION_TITLE.test(m.title ?? ""));
  const otherMembers = members.filter((m) => !PRODUCTION_TITLE.test(m.title ?? ""));
  const memberOption = (m: Member) => (
    <option key={m.user_id} value={m.user_id}>
      {m.name}
      {m.title ? `, ${m.title}` : ""}
    </option>
  );

  const crewEditor = () => (
    <div className="mt-3 space-y-2">
      {crew.map((c) => (
        <div key={c.id} className="flex items-center gap-2">
          <span className="w-28 shrink-0 text-xs font-semibold">{c.role}</span>
          <select
            className="flex-1 rounded-lg border border-rule bg-paper-raised px-3 py-1.5 text-sm press focus:border-signal focus-ring"
            value={c.user_id ?? ""}
            onChange={(e) => setCrewPerson(c.id, e.target.value || null)}
          >
            <option value="">Not filled yet</option>
            {productionMembers.length > 0 && (
              <optgroup label="Production">{productionMembers.map(memberOption)}</optgroup>
            )}
            {otherMembers.length > 0 && (
              <optgroup label="Everyone else">{otherMembers.map(memberOption)}</optgroup>
            )}
          </select>

          {(isFounder || isContact) && (
            <button
              type="button"
              onClick={() => removeCrewSlot(c.id)}
              className="press rounded-full border border-rule px-2 py-1 text-[11px] text-ink-faint hover:border-signal hover:text-signal focus-ring"
            >
              Remove
            </button>
          )}
        </div>
      ))}
      {(isFounder || isContact) && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <select
            className="rounded-full border border-dashed border-rule bg-paper-raised px-3 py-1.5 text-xs press focus:border-signal focus-ring"
            value={addingOther ? "Other" : ""}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return;
              if (v === "Other") {
                setAddingOther(true);
              } else {
                setAddingOther(false);
                addCrewSlot(v);
              }
            }}
          >
            <option value="">+ Add a role</option>
            {CREW_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {addingOther && (
            <>
              <input
                className="rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs focus:border-signal focus-ring"
                placeholder="Name the role (e.g. Driver, Makeup)"
                value={otherRoleName}
                onChange={(e) => setOtherRoleName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && otherRoleName.trim()) {
                    addCrewSlot(`Other: ${otherRoleName.trim()}`);
                    setOtherRoleName("");
                    setAddingOther(false);
                  }
                }}
                autoFocus
              />
              <Button
                size="sm"
                disabled={!otherRoleName.trim() || busy}
                onClick={() => {
                  addCrewSlot(`Other: ${otherRoleName.trim()}`);
                  setOtherRoleName("");
                  setAddingOther(false);
                }}
              >
                Add
              </Button>
              <button
                type="button"
                className="text-[11px] text-ink-faint hover:text-signal"
                onClick={() => {
                  setAddingOther(false);
                  setOtherRoleName("");
                }}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <AppShell eyebrow="Content & strategy">
      <Seo
        title="Content & strategy · Site 99"
        description="Content pipeline from idea to posted."
        path="/app/content"
        noindex
      />
      <PageHeader
        eyebrow="Content & strategy"
        title="Pipeline."
        lede="Every idea from first thought to posted. The stage only moves when the right person takes the next step."
        actions={
          isStaff ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={openShot}>Add a shot idea</Button>
              <Button onClick={() => { setFresh(emptyNew); setNewOpen(true); }}>
                <Plus />
                New idea
              </Button>
            </div>
          ) : undefined
        }
      />

      <FilterBar>
        <Segmented<"board" | "list" | "archive">
          value={view}
          onChange={(v) => setView(v)}
          options={[
            { value: "board", label: phone ? "By stage" : "Board" },
            ...(phone ? [] : [{ value: "list" as const, label: "List" }]),
            { value: "archive", label: "Idea archive" },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Search items…" />
        <MoreFilters inUse={[owner, type, person].filter((v) => v !== "all").length}>
        {view !== "archive" && (
          <SelectFilter
            label="Belongs to"
            value={owner}
            onChange={setOwner}
            options={[{ value: "all", label: "Everything" }, { value: "", label: "No one yet" }, ...ownerOptions]}
          />
        )}
        <SelectFilter
          label="Type"
          value={type}
          onChange={setType}
          options={[{ value: "all", label: "All types" }, ...TYPES.map((t) => ({ value: t, label: t }))]}
        />
        <SelectFilter
          label="Person"
          value={person}
          onChange={setPerson}
          options={[{ value: "all", label: "Anyone" }, ...people.map((p) => ({ value: p, label: p }))]}
        />
        {view === "list" && (
          <SelectFilter
            label="Stage"
            value={stage}
            onChange={setStage}
            options={[{ value: "all", label: "All stages" }, ...STAGES.map((s) => ({ value: s, label: s }))]}
          />
        )}
        </MoreFilters>
        <span className="ml-auto text-sm text-ink-soft max-md:hidden">
          {view === "archive" ? `${unclaimed.length} unclaimed` : `${filtered.length} items`}
        </span>
      </FilterBar>

      {view === "archive" ? (
        <>
          <DataTable
            rows={unclaimed}
            columns={archiveColumns}
            rowKey={(r) => r.id}
            loading={loading}
            onRowClick={openEdit}
            empty="No ideas waiting for a resident or project."
          />
          <p className="mt-3 text-xs text-ink-faint">
            Ideas with nothing attached yet. Give one a resident or a project and it joins the board straight away.
          </p>
        </>
      ) : view === "list" ? (
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.id}
          loading={loading}
          onRowClick={openEdit}
          empty="No content items yet."
        />
      ) : phone ? (
        <PhonePipeline loading={loading} stages={STAGES} note={STAGE_NOTE} onOpen={(id) => { const i = items.find((x) => x.id === id); if (i) openEdit(i); }} rows={filtered.map((i) => ({ id: i.id, title: i.title, stage: i.stage, cancelled: !!i.cancelled_at && !i.posted_at, sub: [ownerLabel(i), i.planned_at && !i.posted_at ? `planned ${new Date(i.planned_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" })}` : null, refCode(i.ref_no)].filter(Boolean).join(", ") }))} />
      ) : (
        <div className="surface p-3 md:p-4">
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:snap-none" tabIndex={0} role="region" aria-label="Pipeline board, scroll sideways for more stages">
          {STAGES.map((s) => {
            const col = filtered.filter((i) => i.stage === s);
            return (
              <section key={s} aria-label={s} className="flex max-h-[75vh] min-h-[16rem] w-[78vw] max-w-72 shrink-0 snap-start flex-col rounded-lg bg-paper-sunken p-3 md:w-[232px]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-bold text-ink">{s}</h2>
                  <span className="num text-sm font-semibold text-ink-soft">{col.length}</span>
                </div>
                <p className="mb-3 text-[13px] text-ink-soft">{STAGE_NOTE[s]}</p>
                <div className="-mx-1 flex-1 space-y-2 overflow-y-auto px-1 pb-1">
                  {col.map((i) => (
                    <article
                      key={i.id}
                      onClick={() => openEdit(i)}
                      className="card-lift relative cursor-pointer rounded-lg bg-paper-raised p-3 shadow-[0_1px_2px_hsl(var(--ink)/0.1),0_8px_16px_-12px_hsl(var(--ink)/0.35)]"
                    >
                      <div className="num text-xs text-ink-faint">
                        {refCode(i.ref_no)}
                        {(i as { spontaneous?: boolean }).spontaneous && <span className="ml-1.5 rounded bg-signal/10 px-1 text-signal">Added on the shoot day</span>}
                      </div>
                      <button type="button" className={`focus-ring block w-full rounded text-left text-[15px] font-bold leading-snug ${i.cancelled_at && !i.posted_at ? "text-ink-faint line-through decoration-state-stop decoration-2" : "text-ink"}`}>{i.title}</button>
                      {i.cancelled_at && !i.posted_at && <div className="mt-1 text-[11px] font-semibold text-state-stop">Post cancelled{i.cancelled_reason ? `: ${i.cancelled_reason}` : ""}</div>}
                      <div className="mt-1 text-[13px] text-ink-soft">
                        {ownerLabel(i)}
                        {", "}
                        <span>{i.content_type}</span>
                      </div>
                      {externalUrl(i.link) && (
                        <a
                          href={externalUrl(i.link) ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-signal hover:underline"
                        >
                          Open reference <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-ink-faint truncate">Idea by {authorName(i.added_by)}</span>
                        {(i.shoot_at || i.planned_at) && (
                          <span className="num text-[11px] rounded-full bg-paper-sunken px-2 py-0.5 text-ink-soft">
                            {i.shoot_at ?? i.planned_at}
                          </span>
                        )}
                      </div>
                      {quickButtons(i, "mt-2.5")}
                    </article>
                  ))}
                  {!col.length && s !== "Idea" && <p className="px-1 py-2 text-sm text-ink-soft">Empty</p>}
                  {isStaff && s === "Idea" && (
                    <button
                      className="press w-full rounded-xl border border-dashed border-rule px-3 py-2.5 text-left text-xs font-semibold text-ink-faint hover:border-signal hover:text-signal hover:bg-paper-sunken focus-ring"
                      onClick={() => { setFresh(emptyNew); setNewOpen(true); }}
                    >
                      + Add idea
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
        </div>
      )}

      {/* Shot on the day */}
      <Dialog open={shotOpen} onOpenChange={setShotOpen}>
        <DialogContent className="max-w-md bg-paper text-ink border-rule">
          <DialogHeader>
            <DialogTitle className="display text-xl">Add a shot idea</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-ink-soft">For an idea that came up and was shot on a shoot day. It goes straight to editing.</p>
          <label className="text-sm"><span className="eyebrow text-ink-faint">Shoot day</span>
            <select className="mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm" value={shot.day} onChange={(e) => setShot({ ...shot, day: e.target.value })}>
              <option value="">Pick the shoot day…</option>
              {shotDays.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select></label>
          <label className="text-sm"><span className="eyebrow text-ink-faint">Title</span>
            <input className="mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm" value={shot.title} onChange={(e) => setShot({ ...shot, title: e.target.value })} /></label>
          <label className="text-sm"><span className="eyebrow text-ink-faint">Type</span>
            <select className="mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm" value={shot.type} onChange={(e) => setShot({ ...shot, type: e.target.value })}>
              {["Vertical short-form video", "Long-form video", "Carousel", "Poster", "Photo set", "Campaign", "Strategy"].map((t) => <option key={t}>{t}</option>)}
            </select></label>
          <label className="text-sm"><span className="eyebrow text-ink-faint">Notes</span>
            <textarea rows={2} className="mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm" value={shot.notes} onChange={(e) => setShot({ ...shot, notes: e.target.value })} /></label>
          <label className="text-sm"><span className="eyebrow text-ink-faint">Footage link (optional)</span>
            <input className="mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm" value={shot.link} onChange={(e) => setShot({ ...shot, link: e.target.value })} /></label>
          <Button disabled={busy || !shot.day || !shot.title.trim()} onClick={addShot}>Add and send to editing</Button>
        </DialogContent>
      </Dialog>

      {/* New idea — lean form */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-lg bg-paper text-ink border-rule">
          <DialogHeader>
            <DialogTitle className="display text-xl">New idea</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              <span className="eyebrow text-ink-faint">Name of the idea</span>
              <input
                autoFocus
                className={field}
                value={fresh.title}
                onChange={(e) => setFresh({ ...fresh, title: e.target.value })}
              />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Resident or project</span>
              {ownerSelect(fresh.owner, (v) => setFresh({ ...fresh, owner: v }))}
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Type</span>
              <select
                className={field}
                value={fresh.content_type}
                onChange={(e) => setFresh({ ...fresh, content_type: e.target.value })}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="eyebrow text-ink-faint">Reference link</span>
              <input
                type="url"
                inputMode="url"
                autoComplete="url"
                className={field}
                placeholder="https://…"
                value={fresh.link}
                onChange={(e) => setFresh({ ...fresh, link: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="eyebrow text-ink-faint">Notes</span>
              <textarea
                rows={3}
                className={field}
                value={fresh.notes}
                onChange={(e) => setFresh({ ...fresh, notes: e.target.value })}
              />
            </label>
          </div>

          <p className="text-xs text-ink-faint">
            Saved as a new Idea, dated today, with its own code and your name on it, none of which can be changed later.
          </p>

          <DialogFooter className="mt-2 flex items-center gap-2">
            <Button variant="outline" onClick={() => setNewOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={saveNew} disabled={busy}>
              {busy ? "Saving…" : "Log the idea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail + next step */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-paper text-ink border-rule">
          <DialogHeader>
            <DialogTitle className="display text-xl">{editing?.title}</DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-paper-sunken px-3 py-2 text-[11px] text-ink-soft">
              <span className="num font-semibold text-ink">{refCode(editing.ref_no)}</span>
              <StatusChip value={editing.stage} />
              <span>
                Added by <span className="font-semibold text-ink">{authorName(editing.added_by)}</span>
              </span>
              <span className="num">{editing.added_on}</span>
              <span className="ml-auto">
                Contact: <span className="text-ink">{authorName(res?.contact_user_id ?? null)}</span> · Handler:{" "}
                <span className="text-ink">{authorName(res?.handler_user_id ?? null)}</span>
              </span>
            </div>
          )}

          {stepPanel()}

          {editing && externalUrl(editing.link) && (
            <a
              href={externalUrl(editing.link) ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rule px-3 text-sm font-semibold text-signal hover:border-signal"
            >
              Open reference link <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}

          {editing && crew.length > 0 && editing.stage !== "Idea" && editing.stage !== "Approved" && (
            <div className="rounded-xl border border-rule p-3 text-xs text-ink-soft">
              <span className="eyebrow text-ink-faint">Production team</span>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                {crew.map((c) => (
                  <span key={c.id}>
                    {c.role}: <span className="font-semibold text-ink">{authorName(c.user_id)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {editing && (editing.posted_links ?? []).length > 0 && (
            <div className="rounded-xl border border-rule p-3 text-xs">
              <span className="eyebrow text-ink-faint">Posted</span>
              <ul className="mt-1.5 space-y-1">
                {(editing.posted_links ?? []).map((l) => {
                  const { platform, url } = postedLinkParts(l);
                  const wins = ((editing.posted_slots ?? {}) as PostedSlots)[platform]?.windows ?? [];
                  return (
                    <li key={l} className="flex flex-wrap items-center gap-1.5">
                      {platform && <span className="font-semibold text-ink">{platform}</span>}
                      {wins.map((w) => (
                        <span key={w} className="rounded-full border border-rule px-2 py-0.5 text-[11px] text-ink-soft">
                          {postWindowLabel(w)}
                        </span>
                      ))}
                      <a href={url} target="_blank" rel="noreferrer" className="text-signal break-all">
                        {url}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              <span className="eyebrow text-ink-faint">Title</span>
              <input
                className={`${field} ${locked ? "opacity-60" : ""}`}
                value={draft.title}
                disabled={locked}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Resident or project</span>
              {ownerSelect(draft.owner, (v) => setDraft({ ...draft, owner: v }), `${field} ${locked ? "opacity-60" : ""}`, locked)}
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Type</span>
              <select
                className={`${field} ${locked ? "opacity-60" : ""}`}
                value={draft.content_type}
                disabled={locked}
                onChange={(e) => setDraft({ ...draft, content_type: e.target.value })}
              >
                {[...new Set([...TYPES, draft.content_type])].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Reference link</span>
              <input
                type="url"
                inputMode="url"
                autoComplete="url"
                className={field}
                value={draft.link}
                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
                placeholder="Paste a link here"
              />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Scheduled to post (Kampala time)</span>
              <input
                type="datetime-local"
                className={field}
                value={draft.planned_at}
                onChange={(e) => setDraft({ ...draft, planned_at: e.target.value })}
              />
              <span className="mt-1 block text-[11px] text-ink-faint">The client sees this date in their portal.</span>
            </label>

            <label className="text-sm sm:col-span-2">
              <span className="eyebrow text-ink-faint">Notes</span>
              <textarea
                rows={3}
                className={field}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>
          </div>

          <p className="text-xs text-ink-faint">The stage is set by the steps above, it can never be typed in by hand.</p>
          {!isFounder ? (
            <p className="text-xs text-ink-faint">
              Only a founder can change these details. You can still take your own steps on this idea above.
            </p>
          ) : locked ? (
            <p className="text-xs text-ink-faint">
              Title, resident or project and type were locked when this idea was approved. The reference link remains editable,
              and the date comes from its shoot day.
            </p>
          ) : null}

          {editing?.cancelled_at && !editing.posted_at && (
            <div className="rounded-xl border border-state-stop/50 bg-state-stop/10 px-3 py-2 text-sm">
              <div className="font-semibold">This post is cancelled</div>
              {editing.cancelled_reason && <p className="text-ink-soft">{editing.cancelled_reason}</p>}
            </div>
          )}

          <DialogFooter className="mt-2 flex flex-wrap items-center gap-2">
            {isStaff && editing && !editing.posted_at && (
              editing.cancelled_at
                ? <Button variant="outline" onClick={restorePost} disabled={busy}>Restore post</Button>
                : <Button variant="outline" className="text-state-stop" onClick={cancelPost} disabled={busy}><Ban /> Cancel post</Button>
            )}
            {isFounder && (
              <Button variant="ghost" className="mr-auto text-signal hover:bg-[hsl(0_100%_96%)]" onClick={remove} disabled={busy}>
                <Trash2 />
                Delete
              </Button>
            )}
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Close
            </Button>
            {isFounder && (
              <Button onClick={save} disabled={busy}>
                {busy ? "Saving…" : "Save details"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!canEditContent && (
        <div className="mt-8">
          <SectionHeading index="—" title="Read only" hint="Your access" />
          <p className="text-sm text-ink-soft">You can follow the pipeline here, but changes are made by the creative team.</p>
        </div>
      )}
    </AppShell>
  );
}
