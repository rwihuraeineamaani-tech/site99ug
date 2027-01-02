import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Page } from "@/components/client/kit";
import { useClient } from "@/components/client/ctx";

/** The team chat, inside the client app. An open chat on a phone has its own top, so ours steps aside. */
export default function ClientChatFrame({ children }: { children: ReactNode }) {
  const { base } = useClient(), { threadId } = useParams();
  return <div className={threadId ? "client-chat client-chat-open" : "client-chat"}><Page title="Your team" sub="Ask anything, any time" back={base}>{children}</Page></div>;
}
