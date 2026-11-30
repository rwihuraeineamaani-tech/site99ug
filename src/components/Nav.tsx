import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { WipeLink } from "./ThemeWipe";
import { SantaHat } from "./festive/Festive";

const links = [
  { to: "/", label: "Frontier", n: "01" },
  { to: "/archive", label: "Archive", n: "02" },
  { to: "/residents", label: "Residents", n: "03" },
  { to: "/services", label: "Services", n: "04" },
  { to: "/about", label: "About", n: "05" },
  { to: "/philosophy", label: "Philosophy", n: "06" },
  { to: "/ai-automations", label: "AI & Automations", n: "07" },
  { to: "/events", label: "Events", n: "08" },
  { to: "/access", label: "Access", n: "09" },
  { to: "/login", label: "Sign in", n: "10" },
];


const services = [
  { to: "/services#brand-strategy", label: "Brand Strategy & Identity" },
  { to: "/services#content-film", label: "Content & Film" },
  { to: "/services#campaigns", label: "Campaigns & Broadcast" },
  { to: "/services#residency", label: "Digital Residency" },
  { to: "/ai-automations", label: "AI & Automations" },
  { to: "/services#web-design", label: "Website Design" },
  { to: "/services#social-media", label: "Social Media Handling" },
  { to: "/services#production", label: "Production & Live Streaming" },
  { to: "/services#ticketing", label: "Event Ticketing" },
];

const inlineLinks = [
  { to: "/ai-automations", label: "AI & Automations" },
  { to: "/events", label: "Events" },
  { to: "/about", label: "About" },
];



export const Nav = () => {
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const servicesRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);


  useEffect(() => {
    setOpen(false);
    setServicesOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  useEffect(() => {
    if (!servicesOpen) return;
    const handler = (e: MouseEvent) => {
      if (servicesRef.current && !servicesRef.current.contains(e.target as Node)) {
        setServicesOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [servicesOpen]);

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-[100] flex items-center justify-between px-4 py-3 pt-[calc(.75rem+env(safe-area-inset-top))] md:px-16 md:py-5">
        <Link to="/" className="relative flex items-center gap-2 isolate" data-hover style={{ mixBlendMode: "normal" }}>
          <img src={new URL('../assets/site99-logo.png', import.meta.url).href} alt="Site 99" className={`w-auto transition-all duration-300 ${scrolled ? "h-12 md:h-20" : "h-16 md:h-36"}`} style={{ mixBlendMode: "normal", opacity: 1 }} />
          <SantaHat className="!top-[24%] !left-[-3%] !w-[22%]" />
        </Link>


        {/* Desktop inline links */}
        <nav className={`hidden md:flex items-center gap-1 text-site-white rounded-full px-5 py-2.5 transition-all duration-300 ${scrolled ? "opacity-0 pointer-events-none -translate-y-2" : "opacity-100"} ${(pathname !== "/" || servicesOpen) ? "bg-site-black/85 backdrop-blur-md border border-white/10" : "bg-transparent border border-transparent"}`}>
          <div
            className="relative"
            ref={servicesRef}
            onMouseEnter={() => setServicesOpen(true)}
            onMouseLeave={() => setServicesOpen(false)}
          >
            <button
              onClick={() => setServicesOpen((o) => !o)}
              data-hover
              className="mono text-xs uppercase tracking-[0.25em] flex items-center gap-1.5 px-3 py-1.5 hover:opacity-70 transition-opacity"
            >
              Services
              <motion.span
                animate={{ rotate: servicesOpen ? 180 : 0 }}
                transition={{ duration: 0.25 }}
                className="inline-block text-[10px]"
              >
                ▾
              </motion.span>
            </button>
            <AnimatePresence>
              {servicesOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-full left-1/2 -translate-x-1/2 pt-3 min-w-[280px]"
                >
                  <div className="bg-site-black text-site-white border border-white/10 rounded-xl py-2 shadow-2xl">
                    {services.map((s) => (
                      <Link
                        key={s.to}
                        to={s.to}
                        data-hover
                        onClick={() => setServicesOpen(false)}
                        className="block px-5 py-2.5 mono text-[11px] uppercase tracking-[0.2em] hover:bg-site-red transition-colors"
                      >
                        {s.label}
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {inlineLinks.map((l) =>
            l.to === "/ai-automations" ? (
              <WipeLink
                key={l.to}
                to={l.to}
                className="mono text-xs uppercase tracking-[0.25em] px-3 py-1.5 hover:opacity-70 transition-opacity cursor-pointer"
              >
                {l.label}
              </WipeLink>
            ) : (
              <Link
                key={l.to}
                to={l.to}
                data-hover
                className="mono text-xs uppercase tracking-[0.25em] px-3 py-1.5 hover:opacity-70 transition-opacity"
              >
                {l.label}
              </Link>
            )
          )}
        </nav>


        <button
          onClick={() => setOpen((o) => !o)}
          className={`relative z-[200] flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-full px-2 mono text-xs uppercase tracking-[0.25em] font-sans text-site-white transition-all duration-300 md:px-4 ${(pathname !== "/" || scrolled) ? "bg-site-black/85 backdrop-blur-md border border-site-white/10" : "bg-transparent border border-transparent mix-blend-difference"}`}
          data-hover
          aria-label="Toggle menu"
        >
          <span className="hidden md:inline">{open ? "Close" : "Menu"}</span>
          <div className="relative w-8 h-8 flex flex-col justify-center items-end gap-1.5">
            <motion.span
              animate={{ rotate: open ? 45 : 0, y: open ? 4 : 0, width: open ? 32 : 32 }}
              className="block h-px bg-current origin-center"
            />
            <motion.span
              animate={{ rotate: open ? -45 : 0, y: open ? -3 : 0, width: open ? 32 : 20 }}
              className="block h-px bg-current origin-center"
            />
          </div>
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: "circle(0% at 100% 0%)" }}
            animate={{ clipPath: "circle(150% at 100% 0%)" }}
            exit={{ clipPath: "circle(0% at 100% 0%)" }}
            transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-[150] overflow-y-auto overscroll-contain bg-site-red text-site-black"
          >
            <button
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              data-hover
              className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-[160] flex min-h-11 min-w-11 items-center justify-center gap-3 mono text-xs uppercase tracking-[0.25em] text-site-black md:right-6"
            >
              <span className="hidden md:inline">Close</span>
              <span className="relative w-8 h-8 flex items-center justify-center">
                <span className="absolute block w-8 h-px bg-current rotate-45" />
                <span className="absolute block w-8 h-px bg-current -rotate-45" />
              </span>
            </button>
            <div className="flex min-h-full w-full flex-col justify-between gap-8 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(5.5rem+env(safe-area-inset-top))] md:gap-10 md:p-12 md:pt-28">
              <nav className="flex flex-1 flex-col justify-center gap-1 md:gap-4">
                {links.map((l, i) => (
                  <motion.div
                    key={l.to}
                    initial={{ opacity: 0, y: 60 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link
                      to={l.to}
                      className="group flex min-h-12 items-baseline gap-4 border-b border-site-black/30 py-2 md:gap-12 md:pb-4"
                      data-hover
                    >
                      <span className="mono text-xs md:text-sm">{l.n}</span>
                      <span className="display flex-1 transition-transform duration-500 group-hover:translate-x-4" style={{ fontSize: "clamp(1.75rem, 6vw, 6rem)", lineHeight: 0.95 }}>
                        {l.label}
                      </span>
                      <span className="mono text-xs hidden md:inline opacity-0 group-hover:opacity-100 transition">→</span>
                    </Link>
                  </motion.div>
                ))}
              </nav>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
                className="flex flex-col md:flex-row justify-between gap-4 mono text-xs uppercase tracking-widest"
              >
                <span>© SITE 99, Narrative Control Co.</span>
                <span>Lat 0.000 · Long 99.000</span>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
