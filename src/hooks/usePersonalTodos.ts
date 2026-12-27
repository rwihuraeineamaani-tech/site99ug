import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addPersonalTodo,
  completePersonalTodo,
  deletePersonalTodo,
  listPersonalTodos,
  restorePersonalTodo,
  snoozePersonalTodo,
  updatePersonalTodo,
  type PersonalTodo,
  type TodoInput,
} from "@/lib/personalTodos";

/** The signed-in staff member's own to-dos, shared by the To-Do page and the dashboard card. */
export function usePersonalTodos(userId?: string | null, enabled = true) {
  const qc = useQueryClient();
  const key = ["personal-todos", userId ?? "none"];
  const query = useQuery({ queryKey: key, queryFn: listPersonalTodos, enabled: !!userId && enabled, staleTime: 30_000 });

  const put = useCallback((row: PersonalTodo) => {
    qc.setQueryData<PersonalTodo[]>(key, (cur = []) => (cur.some((t) => t.id === row.id) ? cur.map((t) => (t.id === row.id ? row : t)) : [...cur, row]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, userId]);
  const drop = useCallback((id: string) => {
    qc.setQueryData<PersonalTodo[]>(key, (cur = []) => cur.filter((t) => t.id !== id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, userId]);

  return {
    todos: query.data ?? [],
    loading: query.isLoading && !!userId && enabled,
    error: query.isError,
    refetch: query.refetch,
    add: async (input: TodoInput) => { const row = await addPersonalTodo(input); put(row); return row; },
    update: async (id: string, patch: Parameters<typeof updatePersonalTodo>[1]) => { const row = await updatePersonalTodo(id, patch); put(row); return row; },
    remove: async (id: string) => { await deletePersonalTodo(id); drop(id); },
    restore: async (row: PersonalTodo) => { const back = await restorePersonalTodo(row); put(back); return back; },
    complete: async (id: string) => { const row = await completePersonalTodo(id); put(row); return row; },
    snooze: async (id: string, until: Date) => { const row = await snoozePersonalTodo(id, until); put(row); return row; },
  };
}
