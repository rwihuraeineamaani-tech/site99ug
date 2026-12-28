import { supabase } from "@/integrations/supabase/client";
import { cleanName, fileProblem, storedFile, type ViewDoc } from "@/lib/files";
import type { ChatPerson } from "@/lib/chat";
import type { ContractForPdf } from "@/lib/contractPdf";

/** A file on a chat message. It lives in a private store that only the two people in that chat can open. */
export type ChatFile = { name: string; size: number; type: string; path: string };
export const CHAT_BUCKET = "chat-files";

/** The words a message carries when it is only files, so phone alerts and the chat list say what came. */
export const fileLine = (files: { name: string }[]) => `📎 ${files.map((f) => f.name.replace(/\s+/g, " ")).join(", ")}`.slice(0, 600);
export const onlyFiles = (text: string, files?: { name: string }[] | null) => !!files?.length && text === fileLine(files);
/** Files a message really holds. A path outside this chat is dropped, whoever wrote it. */
export function filesOf(m: { thread_id: string; files?: unknown }): ChatFile[] {
  return Array.isArray(m.files) ? (m.files as ChatFile[]).filter((f) => f && typeof f.name === "string" && typeof f.path === "string" && f.path.startsWith(`${m.thread_id}/`)) : [];
}
export const plan = (threadId: string, f: File): ChatFile => ({ name: f.name.slice(0, 200), size: f.size, type: f.type || "application/octet-stream", path: `${threadId}/${crypto.randomUUID()}-${cleanName(f.name)}` });
export async function putFile(f: File, to: ChatFile) {
  const { error } = await supabase.storage.from(CHAT_BUCKET).upload(to.path, f, { contentType: to.type });
  /* Trying again after a dropped connection finds the files that already arrived. */
  if (error && !/exist|duplicate/i.test(error.message)) throw error;
}
export const dropFiles = async (l: ChatFile[]) => { if (l.length) await supabase.storage.from(CHAT_BUCKET).remove(l.map((f) => f.path)); };
export const chatDoc = (f: ChatFile): ViewDoc => ({ title: f.name, filename: f.name, load: () => storedFile(CHAT_BUCKET, f.path) });
export const checkFiles = (list: File[], have: number, max: number): { ok: File[]; problem: string | null } => {
  let problem: string | null = null; const ok: File[] = [];
  for (const f of list) { const p = fileProblem(f); if (p) problem = p; else if (have + ok.length >= max) { problem = `Up to ${max} files at a time.`; break; } else ok.push(f); }
  return { ok, problem };
};

export type Paper = { id: string; title: string; sub: string; status?: string; client: string; file: () => Promise<File> };
const day = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const span = (a: string | null, b: string | null) => [day(a), day(b)].filter(Boolean).join(" to ");
const copy = (bucket: string, path: string, title: string) => async () => { const b = await storedFile(bucket, path), end = path.match(/\.[a-z0-9]+$/i)?.[0] ?? ""; return new File([b], `${title.replace(/[\\/:*?"<>|]+/g, " ").trim()}${end}`, { type: b.type }); };
type RC = ContractForPdf & { id: string; resident_id: string | null; file_path: string | null };
type OC = { id: string; title: string; party_name: string | null; party_kind: string; file_path: string | null; starts_on: string | null; ends_on: string | null; status: string };
type LD = { id: string; title: string; category: string | null; file_path: string | null };

/** Contracts and company papers that can be shared in this chat. In a client's chat, only that client's own contracts, and never a draft. */
export async function loadPapers(person: ChatPerson): Promise<Paper[]> {
  const toClient = person.person_kind === "client";
  const [r, c, o, l] = await Promise.all([
    supabase.from("residents").select("id, name"),
    supabase.from("resident_contracts").select("*").order("starts_on", { ascending: false }),
    toClient ? Promise.resolve({ data: [], error: null }) : supabase.from("contracts").select("id, title, party_name, party_kind, file_path, starts_on, ends_on, status").not("file_path", "is", null).order("starts_on", { ascending: false }),
    toClient ? Promise.resolve({ data: [], error: null }) : supabase.from("legal_documents").select("id, title, category, file_path").not("file_path", "is", null).order("title"),
  ]);
  const bad = r.error ?? c.error ?? o.error ?? l.error; if (bad) throw new Error(bad.message);
  const names = new Map(((r.data ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const all: Paper[] = [
    ...((c.data ?? []) as unknown as RC[]).map((x) => {
      const client = names.get(x.resident_id ?? "") ?? "Client", title = x.title || "Contract";
      return { id: x.id, title, client, status: x.status, sub: [client, span(x.starts_on, x.ends_on), x.file_path ? "Signed copy" : "Terms, made as a PDF"].filter(Boolean).join(", "),
        file: x.file_path ? copy("resident-contracts", x.file_path, `${client} ${title}`) : async () => { const { contractPdfBlob } = await import("@/lib/contractPdf"); return new File([await contractPdfBlob(x, client)], `${client} ${title} terms.pdf`.replace(/[\\/:*?"<>|]+/g, " "), { type: "application/pdf" }); } };
    }),
    ...((o.data ?? []) as unknown as OC[]).map((x) => ({ id: x.id, title: x.title, client: x.party_name ?? "", status: x.status, sub: [x.party_name, span(x.starts_on, x.ends_on)].filter(Boolean).join(", "), file: copy("legal-files", x.file_path as string, x.title) })),
    ...((l.data ?? []) as unknown as LD[]).map((x) => ({ id: x.id, title: x.title, client: "", sub: x.category || "Company paper", file: copy("legal-files", x.file_path as string, x.title) })),
  ];
  return toClient ? all.filter((x) => x.client === person.display_name && x.status !== "draft") : all;
}
