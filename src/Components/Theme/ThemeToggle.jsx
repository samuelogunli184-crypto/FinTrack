import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "./ThemeContext";

const options = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "auto", label: "Auto", Icon: Monitor },
];

export default function ThemeToggle({ className = "" }) {
  const { preference, theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const Icon = preference === "auto" ? Monitor : theme === "light" ? Sun : Moon;

  useEffect(() => {
    if (!open) return undefined;
    rootRef.current?.querySelector('[role="menuitemradio"][aria-checked="true"]')?.focus();
    const onPointerDown = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = event => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
        const items = [...(rootRef.current?.querySelectorAll('[role="menuitemradio"]') || [])];
        const current = items.indexOf(document.activeElement);
        if (!items.length) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (current + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return <div className={`theme-picker ${className}`.trim()} ref={rootRef}>
    <button ref={triggerRef} type="button" className="theme-toggle" onClick={() => setOpen(value => !value)} aria-label={`Theme preference: ${preference}. Choose theme`} aria-haspopup="menu" aria-expanded={open} title="Choose theme">
      <Icon size={18} aria-hidden="true" />
    </button>
    {open && <div className="theme-popover" role="menu" aria-label="Choose theme">
      {options.map(({ value, label, Icon: OptionIcon }) => <button key={value} type="button" role="menuitemradio" aria-checked={preference === value} className="theme-option" onClick={() => { setTheme(value); setOpen(false); triggerRef.current?.focus(); }}>
        <OptionIcon size={16} aria-hidden="true" /><span>{label}</span>{preference === value && <Check className="theme-option-check" size={15} aria-hidden="true" />}
      </button>)}
    </div>}
  </div>;
}
