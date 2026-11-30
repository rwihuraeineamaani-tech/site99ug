import { useState } from "react";
import { X } from "lucide-react";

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
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Open your Site 99 gift"
        title="Open your Site 99 gift"
        className="festive-gifts fixed bottom-3 right-4 z-[62] flex items-end gap-0.5 drop-shadow-lg transition hover:-translate-y-1"
      >
        {BOXES.map((b, i) => <Box key={i} {...b} />)}
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="Season's greetings from Site 99"
            onClick={(e) => e.stopPropagation()}
            className="festive-card relative w-full max-w-sm overflow-hidden rounded-2xl border-4 border-[#d4a017] bg-[#7a0f1d] p-7 text-center text-[#fdf6e3] shadow-2xl"
          >
            <button onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1 hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
            <div className="mx-auto mb-3 w-fit"><Box {...BOXES[1]} /></div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#f5c542]">Season's greetings</p>
            <h2 className="mt-2 font-serif text-2xl font-semibold">Merry Christmas from Site 99</h2>
            <p className="mt-4 text-sm leading-relaxed text-[#fdf6e3]/90">
              Thank you for every idea, every shoot day and every late edit that made this year ours.
              May your December be full of good food, loud laughter and people you love.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#fdf6e3]/90">
              Here's to a bolder, brighter New Year. We can't wait to create it with you.
            </p>
            <p className="mt-5 text-sm font-semibold text-[#f5c542]">With love, the Site 99 family.</p>
          </div>
        </div>
      )}
    </>
  );
}
