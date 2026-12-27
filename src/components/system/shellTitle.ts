import { createContext, useContext, useEffect } from "react";

/** Lets a page put its own name in the phone header, so the name is not written twice. */
export const ShellTitle = createContext<((t: string | null) => void) | null>(null);
export function useShellTitle(title: unknown) {
  const set = useContext(ShellTitle);
  const text = typeof title === "string" ? title.replace(/\.$/, "") : null;
  useEffect(() => {
    if (!set || !text) return;
    set(text);
    return () => set(null);
  }, [set, text]);
  return !!set && !!text;
}
