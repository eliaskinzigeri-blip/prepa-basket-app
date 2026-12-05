import { memo, useEffect, useRef, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "./Icon";

export function IconButton({ icon, label, onClick }: { icon: IconName; label: string; onClick?: () => void }) {
  return <button type="button" className="pb-icon-btn sm" aria-label={label} onClick={onClick}><Icon name={icon} /></button>;
}
export function BackButton({ to }: { to?: string }) {
  const nav = useNavigate();
  return <IconButton icon="left" label="Retour" onClick={() => (to ? nav(to) : nav(-1))} />;
}
export function Chip({ active, onClick, children, swatch }: { active?: boolean; onClick?: () => void; children: ReactNode; swatch?: string }) {
  return (
    <button type="button" className={`pb-chip${active ? " active" : ""}`} onClick={onClick} aria-pressed={active}>
      {swatch ? <span className="sw" style={{ background: swatch }} /> : null}{children}
    </button>
  );
}
export function Stepper({ value, unit, min = 0, max = 99, onChange, label }: { value: number; unit: string; min?: number; max?: number; onChange: (v: number) => void; label: string }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div className="pb-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} : moins 1`} onClick={() => set(value - 1)}>−</button>
      <output aria-live="polite">{value}<small>{unit}</small></output>
      <button type="button" className="plus" aria-label={`${label} : plus 1`} onClick={() => set(value + 1)}>+</button>
    </div>
  );
}
export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  return <div className={`notice ${tone}`} role={tone === "error" ? "alert" : "status"}><Icon name={tone === "ok" ? "check" : "info"} size="sm" /><span>{children}</span></div>;
}
export function Spinner({ label = "Chargement…" }: { label?: string }) {
  return <div className="spinner-wrap" role="status"><span className="spinner" aria-hidden="true" /><span className="pb-muted">{label}</span></div>;
}
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`pb-toggle${on ? " on" : ""}`} onClick={() => onChange(!on)} />;
}

const TABS: { to: string; icon: IconName; label: string }[] = [
  { to: "/", icon: "home", label: "Accueil" },
  { to: "/lecons", icon: "ball", label: "Leçons" },
  { to: "/entrainements", icon: "cal", label: "Séances" },
  { to: "/dessin", icon: "pen", label: "Dessin" },
  { to: "/match", icon: "trophy", label: "Match" },
  { to: "/equipe", icon: "user", label: "Équipe" },
];
export const BottomNav = memo(function BottomNav() {
  return (
    <div className="navwrap">
      <nav className="pb-nav" aria-label="Navigation principale">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === "/"} className={({ isActive }) => (isActive ? "on" : "")} aria-label={t.label}>
            {({ isActive }) => (<><Icon name={t.icon} size={isActive ? "sm" : undefined} />{isActive ? <span>{t.label}</span> : null}</>)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
});

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus?.(); };
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="sheet pb-glass" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 12 }}><h3 className="s">{title}</h3><IconButton icon="x" label="Fermer" onClick={onClose} /></div>
        {children}
      </div>
    </div>
  );
}

/** Mini rendu de texte : **gras** et listes « - ». */
export function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
  return (
    <div className="rich">
      {lines.map((l, i) => {
        const t = l.trim();
        if (!t) return null;
        if (/^[-•]\s/.test(t)) return <p key={i} className="li">{inline(t.replace(/^[-•]\s/, ""))}</p>;
        if (/^\*\*[^*]+\*\*\s*$/.test(t)) return <h4 key={i}>{inline(t)}</h4>;
        return <p key={i}>{inline(t)}</p>;
      })}
    </div>
  );
}

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("fr-FR", opts).format(new Date(`${iso}T12:00:00`));

export function BottomAction({ children }: { children: ReactNode }) {
  return (<><div className="fade" aria-hidden="true" /><div className="bottom-action">{children}</div></>);
}
