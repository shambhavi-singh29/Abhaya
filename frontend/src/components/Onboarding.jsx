import { useState } from "react";

export const LANGUAGES = [
  { value: "English", label: "English" },
  { value: "Hindi", label: "हिन्दी (Hindi)" },
  { value: "Hinglish", label: "Hinglish" },
  { value: "Bengali", label: "বাংলা (Bengali)" },
  { value: "Tamil", label: "தமிழ் (Tamil)" },
  { value: "Telugu", label: "తెలుగు (Telugu)" },
  { value: "Marathi", label: "मराठी (Marathi)" },
  { value: "Gujarati", label: "ગુજરાતી (Gujarati)" },
  { value: "Kannada", label: "ಕನ್ನಡ (Kannada)" },
  { value: "Malayalam", label: "മലയാളം (Malayalam)" },
  { value: "Punjabi", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { value: "Odia", label: "ଓଡ଼ିଆ (Odia)" }
];

const STEPS = [
  {
    key: "language",
    title: "Choose your preferred language",
    subtitle: "Abhaya can chat and take voice input in 12 Indian languages. You can switch anytime inside the workspace.",
    options: LANGUAGES
  },
  {
    key: "areaType",
    title: "Where do you live?",
    subtitle: "Helps tailor relevant local authorities, legal aid offices, and schemes.",
    options: [
      { value: "urban", label: "City / Metro" },
      { value: "town", label: "Small Town" },
      { value: "rural", label: "Village / Rural" }
    ]
  },
  {
    key: "ageGroup",
    title: "Age group",
    subtitle: "Used only to match age-specific schemes and legal protections.",
    options: [
      { value: "under_18", label: "Under 18" },
      { value: "18_25", label: "18 – 25" },
      { value: "26_45", label: "26 – 45" },
      { value: "46_60", label: "46 – 60" },
      { value: "60_plus", label: "60+" }
    ]
  },
  {
    key: "workRole",
    title: "What describes you best?",
    subtitle: "Helps highlight workplace, maternity, wage, or self-employment rights.",
    options: [
      { value: "salaried", label: "Salaried Employee" },
      { value: "daily_wage", label: "Daily Wage / Informal Worker" },
      { value: "self_employed", label: "Self-Employed / Business" },
      { value: "homemaker", label: "Homemaker" },
      { value: "student", label: "Student" }
    ]
  },
  {
    key: "topic",
    title: "What brings you here today?",
    subtitle: "You can ask about any women's rights, safety, or welfare topic once inside.",
    options: [
      { value: "home_safety", label: "Home & Family Safety" },
      { value: "work_wages", label: "Workplace & Wages" },
      { value: "online_trouble", label: "Online / Cyber Safety" },
      { value: "schemes_money", label: "Govt Schemes & Loans" },
      { value: "general", label: "General Legal Guidance" }
    ]
  }
];

export default function Onboarding({ profile, onChange, onComplete }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  return (
    <div className="container">
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8
          }}
        >
          <span style={{ color: "var(--muted)", fontSize: 13, fontWeight: 600 }}>
            Step {step + 1} of {STEPS.length}
          </span>
          <button type="button" className="btn-secondary" onClick={onComplete}>
            Skip to Chat
          </button>
        </div>

        <h2 style={{ margin: "4px 0 6px" }}>{current.title}</h2>
        <p style={{ color: "var(--muted)", margin: "0 0 18px", fontSize: 14 }}>
          {current.subtitle}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginBottom: 24 }}>
          {current.options.map((opt) => {
            const selected = profile[current.key] === opt.value;
            return (
              <button
                type="button"
                key={opt.value}
                className={selected ? "btn-primary" : "btn-secondary"}
                onClick={() =>
                  onChange({
                    ...profile,
                    [current.key]: opt.value,
                    dialectLabel:
                      current.key === "language" ? opt.value : profile.dialectLabel
                  })
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={step === 0}
            onClick={() => setStep((s) => s - 1)}
            style={{ opacity: step === 0 ? 0.5 : 1 }}
          >
            Back
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setStep((s) => s + 1)}
            >
              Next
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={onComplete}>
              Open Abhaya Workspace
            </button>
          )}
        </div>
      </div>
    </div>
  );
}