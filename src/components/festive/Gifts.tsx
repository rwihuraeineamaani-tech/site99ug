import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

const BOXES = [
  { box: "#c8102e", ribbon: "#f5c542", w: 34, h: 30, tilt: -6 },
  { box: "#1f7a3a", ribbon: "#f4f1ea", w: 44, h: 40, tilt: 0 },
  { box: "#d4a017", ribbon: "#c8102e", w: 30, h: 26, tilt: 7 },
];

function Box({ box, ribbon, w, h, tilt }: (typeof BOXES)[number]) {
  return (
    <svg width={w} height={h + 10} viewBox="0 0 40 46" style={{ transform: `rotate(${tilt}deg)` }} aria-hidden>
      <path d="M20 10 C12 0 6 6 14 10 M20 10 C28 0 34 6 26 10" stroke={ribbon} strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="4" y="18" width="32" height="27" rx="2" fill={box} />
      <rect x="2" y="10" width="36" height="9" rx="2" fill={box} style={{ filter: "brightness(1.15)" }} />
      <rect x="17" y="10" width="6" height="35" fill={ribbon} />
      <rect x="4" y="18" width="32" height="3" fill="#000" opacity=".15" />
    </svg>
  );
}

export function FestiveGifts() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    const show = () => setOpen(true);
    addEventListener("site99:festive-gift", show);
    return () => removeEventListener("site99:festive-gift", show);
  }, []);
  const isPortal = /^\/(portal|talent-portal)(\/|$)/.test(pathname) || pathname === "/residents/portal";
  const isStaff = /^\/app(\/|$)/.test(pathname);
  const message = isPortal ? {
    title: "Your brand, our favourite gift.",
    first: "This Christmas, we’re celebrating the trust you’ve placed in Site 99 and the stories we’ve brought to life together. Thank you for letting us be part of your journey.",
    second: "May your festive season bring time to recharge, moments worth keeping and fresh inspiration for your brand in the New Year.",
    signoff: "Merry Christmas, your Site 99 team.",
  } : isStaff ? {
    title: "To the people behind the magic.",
    first: "Every shoot, brave idea and final edit carries a little of you. Thank you for the care and creativity you’ve poured into Site 99 this year.",
    second: "This Christmas, make room for rest, good food and your favourite people. Here’s to creating something remarkable together in the New Year.",
    signoff: "Merry Christmas, the Site 99 family.",
  } : {
    title: "A little Christmas magic from Site 99.",
    first: "From our creative corner in Uganda to wherever you’re celebrating, we’re sending you a season full of laughter, good company and stories worth sharing.",
    second: "May Christmas bring you joy and the New Year bring bold ideas to life. Here’s to new connections and beautiful possibilities.",
    signoff: "With festive wishes, Site 99.",
  };
  return (
    <>
      <Button variant="ghost"
        onClick={() => setOpen(true)}
        aria-label="Open your Site 99 gift"
        title="Open your Site 99 gift"
        className="festive-gifts fixed right-4 z-[62] flex h-auto items-end gap-0.5 p-0 drop-shadow-lg transition hover:-translate-y-1 hover:bg-transparent [&_svg]:!size-auto"
      >
        {BOXES.map((b, i) => <Box key={i} {...b} />)}
      </Button>
      {open && (
        <div className="festive-backdrop fixed inset-0 z-[80] flex items-center justify-center p-5 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="Season's greetings from Site 99"
            onClick={(e) => e.stopPropagation()}
            aria-modal="true"
            className="festive-card relative max-h-[calc(100dvh-40px)] w-full max-w-sm overflow-y-auto rounded-lg border-4 p-7 text-center shadow-2xl"
          >
            <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close" className="festive-close absolute right-2 top-2">
              <X className="h-5 w-5" />
            </Button>
            <div className="mx-auto mb-3 w-fit"><Box {...BOXES[1]} /></div>
            <p className="festive-accent text-xs uppercase">Season's greetings</p>
            <h2 className="mt-2 text-2xl font-semibold">{message.title}</h2>
            <p className="mt-4 text-sm leading-relaxed">
              {message.first}
            </p>
            <p className="mt-3 text-sm leading-relaxed">
              {message.second}
            </p>
            <p className="festive-accent mt-5 text-sm font-semibold">{message.signoff}</p>
          </div>
        </div>
      )}
    </>
  );
}
