import { Phone, ShieldAlert } from "lucide-react";

export default function HelplineStrip({ helplines = [], onQuickExit }) {
  return (
    <header className="helpline-strip">
      <Phone size={16} color="#b84a5e" />
      {helplines.map((h) => (
        <a key={h.id || h.number} className="helpline-pill" href={`tel:${h.number}`}>
          {h.number} · {h.shortLabel}
        </a>
      ))}
      <button type="button" className="quick-exit" onClick={onQuickExit}>
        <ShieldAlert size={14} style={{ verticalAlign: "middle", marginRight: 4 }} />
        Quick Exit
      </button>
    </header>
  );
}