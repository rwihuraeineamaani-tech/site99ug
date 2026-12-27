import { useEffect, useState } from "react";
import { useMyRoles } from "@/hooks/useMyRoles";
import { loadChatThreads } from "@/lib/chat";
import { onChatChanged } from "@/lib/chatLive";

export function useChatUnread() {
  const { userId } = useMyRoles();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    const look = () => { loadChatThreads(userId).then((rows) => live && setUnread(rows.reduce((sum, row) => sum + row.unread, 0))).catch(() => undefined); };
    look();
    const timer = window.setInterval(look, 30000), off = onChatChanged(look);
    return () => { live = false; window.clearInterval(timer); off(); };
  }, [userId]);
  return unread;
}
