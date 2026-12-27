/** A person's own to-dos. Private to their owner; reads and writes go through row-level rules. */
import { supabase } from "@/integrations/supabase/client";
import type { PersonalTodo } from "@/lib/todoList";
import type { Repeat } from "@/lib/todoDates";

export type { PersonalTodo };

export type TodoInput = {
  title: string;
  note: string | null;
  due_date: string | null;
  due_time: string | null;
  remind_minutes: number | null;
  repeat: Repeat;
  repeat_dom: number | null;
  source_ref?: string | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => supabase.from("personal_todos" as never) as any;
const DONE_KEPT_DAYS = 30;

/** Open to-dos, plus the ones finished in the last 30 days. */
export async function listPersonalTodos(): Promise<PersonalTodo[]> {
  const since = new Date(Date.now() - DONE_KEPT_DAYS * 86_400_000).toISOString();
  const { data, error } = await table().select("*").or(`done_at.is.null,done_at.gte.${since}`).order("created_at", { ascending: true }).order("id").limit(1000);
  if (error) throw error;
  return (data ?? []) as PersonalTodo[];
}

export async function addPersonalTodo(input: TodoInput): Promise<PersonalTodo> {
  const { data, error } = await table().insert(input).select("*").single();
  if (error) throw error;
  return data as PersonalTodo;
}

export async function updatePersonalTodo(id: string, patch: Partial<TodoInput> & { snoozed_until?: string | null; done_at?: string | null }): Promise<PersonalTodo> {
  const { data, error } = await table().update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return data as PersonalTodo;
}

export async function deletePersonalTodo(id: string): Promise<void> {
  const { error } = await table().delete().eq("id", id);
  if (error) throw error;
}

/** Puts a deleted to-do back exactly as it was. */
export async function restorePersonalTodo(row: PersonalTodo): Promise<PersonalTodo> {
  const { updated_at: _u, ...rest } = row;
  const { data, error } = await table().insert(rest).select("*").single();
  if (error) throw error;
  return data as PersonalTodo;
}

export async function completePersonalTodo(id: string): Promise<PersonalTodo> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)("complete_personal_todo", { _id: id });
  if (error) throw error;
  return data as PersonalTodo;
}

export async function snoozePersonalTodo(id: string, until: Date): Promise<PersonalTodo> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)("snooze_personal_todo", { _id: id, _until: until.toISOString() });
  if (error) throw error;
  return data as PersonalTodo;
}

/** A plain sentence for a save that did not go through. */
export function saveErrorWords(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "";
  const offline = (typeof navigator !== "undefined" && navigator.onLine === false) || /failed to fetch|network|load failed/i.test(message);
  if (offline) return "You are offline, so this was not saved. Your text is still here. Try again when you are back online.";
  return "This was not saved. Your text is still here. Try again.";
}

/** A plain sentence for a tick, snooze or delete that did not go through. */
export function actionErrorWords(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "";
  const offline = (typeof navigator !== "undefined" && navigator.onLine === false) || /failed to fetch|network|load failed/i.test(message);
  return offline ? "You are offline, so that did not go through. Try again when you are back online." : "That did not go through. Try again.";
}
