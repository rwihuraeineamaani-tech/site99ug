import { createContext, useContext } from "react";
import { toast } from "sonner";
import type { ClientInfo, Part, Post } from "@/lib/clientApp";

export type ClientCtx = {
  c: ClientInfo; posts: Post[] | null; refresh: () => void; base: string; userId: string;
  /** The team looking at the client's app. Everything opens, nothing can be answered for the client. */
  preview: boolean; can: (p: Part | "posts") => boolean;
};
export const Ctx = createContext<ClientCtx | null>(null);
export function useClient() { const v = useContext(Ctx); if (!v) throw new Error("Outside the client app"); return v; }
/** Runs a change, says what went wrong, and never lets the team answer in the client's place. */
export function useAct() {
  const { preview } = useClient();
  return async (run: () => Promise<unknown>, ok?: string) => {
    if (preview) { toast("Only the client can do this. You are looking at their app."); return false; }
    try { await run(); if (ok) toast.success(ok); return true; } catch (e) { toast.error((e as Error).message); return false; }
  };
}
