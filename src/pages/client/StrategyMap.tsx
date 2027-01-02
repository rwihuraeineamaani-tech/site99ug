import { useEffect, useMemo, useState } from "react";
import { ReactFlow, Background, Controls, type Node, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/components/client/ctx";
import { Card, Page, Soft } from "@/components/client/kit";
import { NODE_TONE, type MapEdge, type MapNode } from "@/lib/strategy";

type Map = { title: string; notes: string | null; nodes: MapNode[]; edges: MapEdge[]; approved_at: string | null };

export default function PortalStrategy() {
  const { c, base } = useClient(), clientId = c.id;
  const [map, setMap] = useState<Map | null>(null);
  const [ready, setReady] = useState(false);
  const mode = "light";

  useEffect(() => {
    if (!clientId) return;
    (async () => {
      const [m] = await Promise.all([
        supabase.from("strategy_maps").select("title, notes, nodes, edges, approved_at").eq("resident_id", clientId).eq("review_state", "approved").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      const raw = m.data as unknown as (Omit<Map, "nodes" | "edges"> & { nodes: unknown; edges: unknown }) | null;
      setMap(raw ? { ...raw, nodes: (Array.isArray(raw.nodes) ? raw.nodes : []) as MapNode[], edges: (Array.isArray(raw.edges) ? raw.edges : []) as MapEdge[] } : null);
      setReady(true);
    })();
  }, [clientId]);

  const nodes: Node[] = useMemo(() => (map?.nodes ?? []).map((n) => ({
    id: n.id,
    position: { x: n.x, y: n.y },
    data: { label: n.detail ? `${n.label}\n${n.detail}` : n.label },
    draggable: false,
    selectable: false,
    connectable: false,
    style: { borderColor: NODE_TONE[n.kind], borderWidth: 2, borderRadius: 12, background: "hsl(var(--paper-raised, var(--paper)))", color: "hsl(var(--ink))", fontSize: 12, whiteSpace: "pre-line" },
  })), [map]);
  const edges: Edge[] = useMemo(() => (map?.edges ?? []).map((e) => ({ ...e, selectable: false })), [map]);

  return (
    <Page title="Your strategy" sub="How it all fits together" back={`${base}/plan`} deep>
      <Card title={map?.title ?? "Strategy map"}>
        {!ready ? <Soft className="mt-2">Opening</Soft> : !map || map.nodes.length === 0 ? <Soft className="mt-2">Your strategy is being prepared.</Soft> : (
          <>
            <div className="mt-3 h-[420px] overflow-hidden rounded-[10px] bg-[#f3f3f5] md:h-[560px]">
              <ReactFlow key={`${nodes.length}`} nodes={nodes} edges={edges} colorMode={mode} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.2} onInit={(rf) => requestAnimationFrame(() => rf.fitView({ padding: 0.15 }))} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}>
                <Background />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
            {map.notes && <p className="mt-3 whitespace-pre-line">{map.notes}</p>}
          </>
        )}
      </Card>
    </Page>
  );
}
