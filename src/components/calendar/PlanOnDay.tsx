import { PlanSheet } from "@/components/shoots/DaySheets";
import { useShoots } from "@/hooks/useShoots";

/** Plans a shoot on the day pressed in the calendar, and stays in the calendar afterwards. */
export default function PlanOnDay({ date, client, onClose, onSaved }: { date: string; client?: string; onClose: () => void; onSaved: () => void }) {
  const s = useShoots();
  return <PlanSheet s={s} first={client} on={date} open onClose={onClose} onMade={onSaved} />;
}
