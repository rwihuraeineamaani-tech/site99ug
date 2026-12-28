import { isHeic } from "@/lib/heic";
import { APP_VERSION } from "@/lib/version";
import { useEffect, useState } from "react";
import StaffFileForm from "@/components/people/StaffFileForm";
import { uploadAvatar } from "@/lib/staffProfile";
import { Link, useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import { Avatar, useMyPhoto } from "@/components/system/MyAvatar";
import { AVATAR_CHANGED } from "@/lib/people";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles, ROLE_LABELS, StaffRole } from "@/hooks/useMyRoles";
import { ThemeMode, THEME_LABELS, readTheme, savedTheme, setTheme } from "@/lib/theme";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  BellRing,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gauge,
  ListChecks,
  LogOut,
  Palette,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  UserCircle,
  Wallet,
  FileText,
} from "lucide-react";
import { usePushNotifications, type PushPreferences } from "@/hooks/usePushNotifications";

type Tab = "profile" | "file" | "appearance" | "notifications" | "account" | "security";

const TABS: { id: Tab; label: string; hint: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", hint: "Name, title, phone and bio", icon: UserCircle },
  { id: "file", label: "Staff file", hint: "ID, next of kin, bank and documents", icon: FileText },
  { id: "appearance", label: "Appearance", hint: "Light or dark, and menu size", icon: Palette },
  { id: "notifications", label: "Notifications", hint: "What reaches your phone", icon: BellRing },
  { id: "account", label: "Account", hint: "Email, access and your pages", icon: User },
  { id: "security", label: "Security", hint: "Password, PIN and devices", icon: ShieldCheck },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="surface space-y-4 rounded-xl p-5 md:p-6">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-ink-soft">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default function Settings() {
  const { userId, email, displayName, title, roles, departments, reload, canSeeFinance, has } = useMyRoles();
  const [params, setParams] = useSearchParams();
  const urlTab = params.get("tab") as Tab | null;
  // The address decides the section, so the phone's back button returns to the list.
  const asked = urlTab && TABS.some((t) => t.id === urlTab) ? urlTab : null;
  const tab: Tab = asked ?? "profile";
  const setTab = (next: Tab | null) => { setParams(next ? { tab: next } : {}); window.scrollTo({ top: 0 }); };
  const photo = useMyPhoto(userId);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const changePhoto = async (f?: File) => {
    if (!f || !userId) return;
    if (!f.type.startsWith("image/") && !isHeic(f)) return toast.error("Choose a picture.");
    if (f.size > 10_000_000) return toast.error("That picture is over 10 MB. Choose a smaller one.");
    setSendingPhoto(true);
    try {
      await uploadAvatar(userId, f);
      window.dispatchEvent(new Event(AVATAR_CHANGED));
      toast.success("Photo updated.");
    } catch (e) { toast.error((e as Error).message); } finally { setSendingPhoto(false); }
  };

  // Profile
  const [name, setName] = useState("");
  const [job, setJob] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [joined, setJoined] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Appearance
  const [theme, setThemeState] = useState<ThemeMode>(readTheme());
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [savingTheme, setSavingTheme] = useState(false);

  // Security
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  // Payment PIN
  const [hasPin, setHasPin] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const push = usePushNotifications(userId);

  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    (async () => {
      const { data } = await supabase
        .from("team_members")
        .select("display_name, title, theme, theme_set_at, created_at, phone, bio, nav_density")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancel) return;
      const row = data as {
        display_name: string | null;
        title: string | null;
        theme: string | null;
        theme_set_at: string | null;
        created_at: string;
        phone: string | null;
        bio: string | null;
        nav_density: string | null;
      } | null;
      setName(row?.display_name ?? displayName ?? "");
      setJob(row?.title ?? "");
      setPhone(row?.phone ?? "");
      setBio(row?.bio ?? "");
      setJoined(row?.created_at ?? null);
      if (row) {
        const mode = savedTheme(row);
        setThemeState(mode);
        setTheme(mode);
      }
      if (row?.nav_density === "compact" || row?.nav_density === "comfortable") {
        setDensity(row.nav_density);
      }
      const { data: pinRow } = await supabase.from("payment_pins").select("user_id").eq("user_id", userId).maybeSingle();
      if (!cancel) setHasPin(!!pinRow);
    })();
    return () => {
      cancel = true;
    };
  }, [userId, displayName]);

  const saveProfile = async () => {
    if (!userId) return;
    if (!name.trim()) {
      toast.error("Please put in your name.");
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase
      .from("team_members")
      .update({
        display_name: name.trim(),
        title: job.trim() || null,
        phone: phone.trim() || null,
        bio: bio.trim() || null,
      })
      .eq("user_id", userId);
    setSavingProfile(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profile saved.");
    reload();
  };

  const pickTheme = async (mode: ThemeMode) => {
    setThemeState(mode);
    setTheme(mode);
    if (!userId) return;
    setSavingTheme(true);
    const { error } = await supabase.from("team_members").update({ theme: mode, theme_set_at: new Date().toISOString() }).eq("user_id", userId);
    setSavingTheme(false);
    if (error) toast.error("Saved on this device only: " + error.message);
  };

  const pickDensity = async (mode: "comfortable" | "compact") => {
    setDensity(mode);
    if (!userId) return;
    const { error } = await supabase.from("team_members").update({ nav_density: mode }).eq("user_id", userId);
    if (error) toast.error("Saved on this device only: " + error.message);
    else toast.success("Menu density saved.");
  };

  const savePin = async () => {
    if (!/^\d{6}$/.test(newPin)) {
      toast.error("The PIN has to be six digits.");
      return;
    }
    if (newPin !== confirmPin) {
      toast.error("The two PINs don't match.");
      return;
    }
    setSavingPin(true);
    const { error } = await supabase.rpc("set_payment_pin", {
      _pin: newPin,
      _current_pin: currentPin || undefined,
    });
    setSavingPin(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setHasPin(true);
    toast.success("Payment PIN saved.");
  };

  const changePassword = async () => {
    if (newPw.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    if (newPw !== confirmPw) {
      toast.error("The two new passwords don't match.");
      return;
    }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({
      password: newPw,
      // Lovable Cloud asks for the current password on a signed-in change.
      current_password: currentPw,
    } as unknown as { password: string });
    setSavingPw(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
    toast.success("Password changed.");
  };

  const changeEmail = async () => {
    const next = newEmail.trim().toLowerCase();
    if (!next.includes("@")) {
      toast.error("Please put in a valid email address.");
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser(
      { email: next },
      { emailRedirectTo: `${window.location.origin}/app/settings` }
    );
    setSavingEmail(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewEmail("");
    toast.success("Check the new inbox and click the link to confirm.");
  };

  const signOutOthers = async () => {
    setSigningOutOthers(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setSigningOutOthers(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Every other device has been signed out. This one stays signed in.");
  };

  const shown = name || displayName || email || "You";
  const roleNames = roles
    .map((r) => ROLE_LABELS[r as StaffRole])
    .filter(Boolean)
    .join(", ");
  const openDepartments = Object.entries(departments)
    .filter(([, v]) => v)
    .map(([k]) => k[0].toUpperCase() + k.slice(1))
    .join(", ");

  const activeTab = TABS.find((t) => t.id === tab)!;

  return (
    <AppShell eyebrow="Settings">
      <PageHeader eyebrow="Team space" title={asked ? `${activeTab.label}.` : "Make it yours."} lede={asked ? undefined : "Your profile, file, look, alerts and security."} className={asked ? "max-md:hidden" : undefined} />
      <div>
        <section aria-label="You" className={cn("hero-ink mb-4 p-5 md:p-7", asked && "max-md:hidden")}>
          <div className="flex items-center gap-4 md:gap-6">
            <label className="group relative shrink-0 cursor-pointer rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-white">
              <Avatar name={shown} photo={photo} className={cn("h-[76px] w-[76px] text-2xl ring-2 ring-white/25 md:h-24 md:w-24 md:text-3xl", sendingPhoto && "opacity-50")} />
              <span className="round absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full bg-white text-[#17171b]"><Camera className="h-[18px] w-[18px]" aria-hidden /></span>
              <input type="file" accept="image/*,.heic,.heif" className="sr-only" aria-label={photo ? "Change your photo" : "Add your photo"} disabled={sendingPhoto} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; changePhoto(f); }} />
            </label>
            <div className="min-w-0 flex-1">
              <h2 className="text-[22px] font-extrabold leading-tight tracking-tight md:text-3xl">{shown}</h2>
              <p className="text-[15px] md:text-base">{job || title || "Team member"}</p>
              <p className="mt-1 truncate text-sm opacity-85">{email ?? ""}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-4 md:grid-cols-4">
            {[["Position", roleNames || "Not set"], ["With us since", joined ? new Date(joined).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "Not recorded"], ["Phone", phone || "Not added"], ["Alerts here", push.status === "enabled" ? "On" : "Off"]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[13px] opacity-80">{k}</dt><dd className="break-words text-[15px] font-bold leading-snug">{v}</dd></div>)}
          </dl>
        </section>

        {/* Phones: a list first, then one section at a time. */}
        {!asked && (
          <nav aria-label="Settings" className="md:hidden">
            <ul className="pane divide-y divide-rule rounded-xl px-3.5">
              {TABS.map((x) => <li key={x.id}><button type="button" onClick={() => setTab(x.id)} className="focus-ring flex min-h-[68px] w-full items-center gap-3.5 py-2.5 text-left"><span className="key grid h-10 w-10 shrink-0 place-items-center rounded-lg"><x.icon className="h-[21px] w-[21px]" aria-hidden /></span><span className="min-w-0 flex-1"><span className="block text-base font-bold text-ink">{x.label}</span><span className="block truncate text-sm text-ink-soft">{x.hint}</span></span><ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden /></button></li>)}
            </ul>
            <Link to="/app/whats-new" className="focus-ring mt-4 flex min-h-11 items-center justify-center text-sm font-semibold text-ink-soft">Site 99 version {APP_VERSION}. See what is new</Link>
          </nav>
        )}
        {asked && <button type="button" onClick={() => setTab(null)} className="focus-ring mb-3 inline-flex min-h-11 items-center gap-1.5 text-base font-bold text-ink md:hidden"><ChevronLeft className="h-5 w-5" aria-hidden />All settings</button>}

        <div className="mb-4 hidden flex-wrap gap-2 md:flex" role="tablist" aria-label="Settings">
          {TABS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={cn("tab-btn focus-ring", tab === x.id && "hero-ink")}>{x.label}</button>)}
          <Link to="/app/whats-new" className="focus-ring ml-auto inline-flex min-h-11 items-center text-sm font-semibold text-ink-soft">Version {APP_VERSION}</Link>
        </div>

        <div className={cn(!asked && "max-md:hidden")}>
          <div className="space-y-4">

            {tab === "file" && userId && (
              <div className="space-y-4">
                <StaffFileForm userId={userId} mode="self" canEditEmployment={has("hr", "managing_director", "founder", "admin")} />
              </div>
            )}
            {tab === "profile" && (
              <Section title="Your profile" hint="How the team and clients see you.">
                <div className="grid gap-4 md:grid-cols-2">
                  {([["name", "Display name", name, setName, "Your name", "text"], ["job", "Job title", job, setJob, "For example Creative Director", "text"], ["phone", "Phone number", phone, setPhone, "For example +256 700 000 000", "tel"]] as [string, string, string, (v: string) => void, string, string][]).map(([id, label, value, set, hint, type]) => (
                    <label key={id} htmlFor={id} className="block text-sm font-semibold text-ink-soft">{label}<input id={id} type={type} value={value} onChange={(e) => set(e.target.value)} placeholder={hint} className="field mt-1.5 min-h-12 w-full text-base" /></label>
                  ))}
                  <label className="block text-sm font-semibold text-ink-soft">Email you sign in with<input value={email ?? ""} readOnly className="field mt-1.5 min-h-12 w-full text-base opacity-70" /></label>
                  <label htmlFor="bio" className="block text-sm font-semibold text-ink-soft md:col-span-2">Short bio<textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line or two about what you do" rows={3} className="field mt-1.5 w-full text-base" /></label>
                </div>
                <button type="button" onClick={saveProfile} disabled={savingProfile} className="ctl ctl-solid focus-ring min-h-12 px-7 text-[15px] font-bold max-md:w-full">{savingProfile ? "Saving…" : "Save"}</button>
              </Section>
            )}

            {tab === "appearance" && (
              <>
                <Section title="Theme" hint="Only the signed-in system changes">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(["light", "dark", "system"] as ThemeMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => pickTheme(m)}
                        className={cn(
                          "rounded-xl border p-4 text-left focus-ring transition-colors",
                          theme === m ? "border-signal bg-signal/5" : "border-rule hover:border-rule-strong"
                        )}
                      >
                        <span aria-hidden className="mb-3 flex h-16 overflow-hidden rounded-lg border border-rule">{(m === "system" ? ["light", "dark"] : [m]).map((x) => <span key={x} className="flex flex-1 flex-col justify-end gap-1.5 p-2.5" style={{ background: x === "dark" ? "#17181d" : "#fbfbfc" }}><span className="h-2 w-3/4 rounded" style={{ background: x === "dark" ? "#ffffff" : "#17171b" }} /><span className="h-2 w-1/2 rounded bg-[#c5281e]" /></span>)}</span>
                        <div className="text-[15px] font-bold">{THEME_LABELS[m]}</div>
                        <div className="mt-1 text-sm text-ink-soft">
                          {m === "dark"
                            ? "Dark, easier at night"
                            : m === "light"
                            ? "Bright, the one everyone starts with"
                            : "Follows your phone or computer"}
                        </div>
                      </button>
                    ))}
                  </div>
                  <p className="text-sm text-ink-soft">
                    {savingTheme ? "Saving…" : "Remembered on your account, so it follows you to any device."}
                  </p>
                </Section>

                <Section title="Menu density" hint="How much room the sidebar menu takes">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["comfortable", "compact"] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => pickDensity(m)}
                        className={cn(
                          "rounded-xl border p-4 text-left focus-ring transition-colors",
                          density === m ? "border-signal bg-signal/5" : "border-rule hover:border-rule-strong"
                        )}
                      >
                        <div className="text-sm font-medium capitalize">{m}</div>
                        <div className="mt-1 text-sm text-ink-soft">
                          {m === "comfortable" ? "Roomy spacing, the default" : "Tighter rows, more items on screen"}
                        </div>
                      </button>
                    ))}
                  </div>
                </Section>
              </>
            )}

            {tab === "notifications" && (
              <Section title="Push notifications" hint="Work alerts on this phone or computer">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper-sunken text-ink"><BellRing className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{push.status === "enabled" ? "Notifications are on" : "Stay ahead of your work"}</div>
                    <p className="mt-1 text-xs text-ink-soft">
                      {push.status === "open-in-new-tab" ? "Open Site 99 in its own browser tab to enable notifications." : push.status === "denied" ? "Notifications are blocked. Allow them in this browser’s site settings." : push.status === "unsupported" ? "This browser does not support web notifications." : push.status === "not-configured" ? "Web push needs to be enabled on the messaging connection." : push.status === "enabled" ? `${push.devices.length} active device${push.devices.length === 1 ? "" : "s"}.` : "Choose which work alerts should reach this device."}
                    </p>
                  </div>
                  {push.status === "open-in-new-tab" ? <Button asChild variant="outline"><a href={window.location.href} target="_blank" rel="noreferrer">Open tab <ExternalLink /></a></Button> : push.status === "enabled" ? <Button variant="outline" onClick={push.disable} disabled={push.busy}>Turn off here</Button> : <Button onClick={push.enable} disabled={push.busy || ["unsupported", "not-configured"].includes(push.status)}>{push.busy ? "Working…" : "Enable notifications"}</Button>}
                </div>

                <div className="divide-y divide-rule rounded-lg border border-rule">
                  {([
                    ["tasks_enabled", "Tasks & deadlines", "Assignments, overdue work, calendar reminders, shoots and Sales follow-ups"],
                    ["approvals_enabled", "Approvals", "New requests, reminders, escalations and decisions"],
                    ["communications_enabled", "Messages & briefs", "Direct messages, briefs, replies and announcements"],
                    ["finance_enabled", "Finance alerts", canSeeFinance || has("founder") ? "Every change to money, plus cash requests, invoices and payments" : "Cash requests, invoices, payment runs and second approvals"],
                  ] as [keyof PushPreferences, string, string][]).map(([key, label, description]) => (
                    <label key={key} className="flex min-h-16 items-center gap-4 px-3 py-3 sm:px-4">
                      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{label}</span><span className="mt-0.5 block text-sm text-ink-soft">{description}</span></span>
                      <Switch checked={push.preferences[key]} onCheckedChange={(checked) => push.updatePreference(key, checked)} aria-label={label} />
                    </label>
                  ))}
                </div>

                {push.status === "enabled" && <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={push.sendTest}>Send test</Button></div>}
                {push.devices.length > 0 && <div><div className="mb-2 text-sm font-semibold text-ink-soft">Connected devices</div><div className="divide-y divide-rule rounded-lg border border-rule">{push.devices.map((device) => <div key={device.id} className="flex min-h-14 items-center gap-3 px-3 py-2"><Smartphone className="h-4 w-4 text-ink-faint" /><div className="min-w-0 flex-1"><div className="truncate text-sm">{device.device_label || "Browser"}</div><div className="text-sm text-ink-soft">Last active {new Date(device.last_seen_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })}</div></div><Button variant="ghost" size="icon-sm" aria-label="Remove device" onClick={() => push.removeDevice(device.id)}><Trash2 /></Button></div>)}</div></div>}
              </Section>
            )}

            {tab === "account" && (
              <>
                <Section title="Account details">
                  <div className="grid gap-4 text-sm">
                    <div className="grid gap-1">
                      <span className="text-sm font-semibold text-ink-soft">Email</span>
                      <span className="text-ink-soft">{email ?? "Not recorded"}</span>
                    </div>
                    <div className="grid gap-1">
                      <span className="text-sm font-semibold text-ink-soft">Roles</span>
                      <span className="text-ink-soft">{roleNames || "No roles yet"}</span>
                    </div>
                    <div className="grid gap-1">
                      <span className="text-sm font-semibold text-ink-soft">On the team since</span>
                      <span className="text-ink-soft">
                        {joined ? new Date(joined).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Not recorded"}
                      </span>
                    </div>
                    <div className="grid gap-1">
                      <span className="text-sm font-semibold text-ink-soft">Areas you can open</span>
                      <span className="text-ink-soft">{openDepartments || "Not recorded"}</span>
                    </div>
                    <p className="text-sm text-ink-soft">
                      Need more access? Ask a managing director or founder, they can change it under System administration.
                    </p>
                  </div>
                </Section>

                <Section title="Quick links" hint="Jump straight to your work">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Link
                      to="/app/kpi"
                      className="flex items-center gap-3 rounded-xl border border-rule p-4 transition-colors hover:border-signal/50 focus-ring"
                    >
                      <Gauge className="h-5 w-5 shrink-0 text-signal" />
                      <span>
                        <span className="block text-sm font-medium">My KPI</span>
                        <span className="block text-sm text-ink-soft">Your targets, earnings and progress</span>
                      </span>
                    </Link>
                    <Link
                      to="/app/todo"
                      className="flex items-center gap-3 rounded-xl border border-rule p-4 transition-colors hover:border-signal/50 focus-ring"
                    >
                      <ListChecks className="h-5 w-5 shrink-0 text-signal" />
                      <span>
                        <span className="block text-sm font-medium">To-Do</span>
                        <span className="block text-sm text-ink-soft">Everything waiting on you</span>
                      </span>
                    </Link>
                  </div>
                </Section>
              </>
            )}

            {tab === "security" && (
              <>
                <Section title="Change password">
                  <div className="space-y-1.5">
                    <Label htmlFor="cpw">Current password</Label>
                    <Input id="cpw" type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="npw">New password</Label>
                    <Input id="npw" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rpw">Confirm new password</Label>
                    <Input id="rpw" type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
                  </div>
                  <Button onClick={changePassword} disabled={savingPw}>
                    {savingPw ? "Changing…" : "Change password"}
                  </Button>
                </Section>

                <Section title="Change email address">
                  <p className="text-sm text-ink-soft">
                    You sign in with <span className="text-ink">{email ?? "Not recorded"}</span>. A confirmation link goes to the
                    new address; until you click it, the old one keeps working.
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="nem">New email address</Label>
                    <Input
                      id="nem"
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="name@site99.co"
                    />
                  </div>
                  <Button onClick={changeEmail} disabled={savingEmail}>
                    {savingEmail ? "Sending…" : "Send confirmation"}
                  </Button>
                </Section>

                {(canSeeFinance || has("admin", "founder", "managing_director")) && (
                  <Section title="Payment PIN">
                    <p className="text-sm text-ink-soft">
                      Money only leaves an account when this six-digit PIN is typed in. Anything at or above the agreed
                      limit also needs a second PIN from a founder or the managing director. Three wrong tries locks it
                      for fifteen minutes. {hasPin ? "You already have a PIN set." : "You have not set one yet."}
                    </p>
                    {hasPin && (
                      <div className="space-y-1.5">
                        <Label htmlFor="cpin">Current PIN</Label>
                        <Input
                          id="cpin"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={currentPin}
                          onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
                        />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="npin">New PIN</Label>
                      <Input
                        id="npin"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rpin">Confirm new PIN</Label>
                      <Input
                        id="rpin"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
                      />
                    </div>
                    <Button onClick={savePin} disabled={savingPin}>
                      {savingPin ? "Saving…" : hasPin ? "Change PIN" : "Set PIN"}
                    </Button>
                    <p className="text-sm text-ink-soft">Never share it. Nobody, including us, can read it back.</p>
                  </Section>
                )}

                <Section title="Signed-in devices" hint="Where this account is currently logged in">
                  <div className="flex items-start gap-3">
                    <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-signal" />
                    <p className="text-sm text-ink-soft">
                      If you have signed in on a shared or lost device, sign out everywhere else in one tap. This
                      device stays signed in; every other phone or computer is logged out and will need the password
                      again.
                    </p>
                  </div>
                  <Button variant="outline" onClick={signOutOthers} disabled={signingOutOthers}>
                    <LogOut className="h-4 w-4" />
                    {signingOutOthers ? "Signing out…" : "Sign out of all other devices"}
                  </Button>
                </Section>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
