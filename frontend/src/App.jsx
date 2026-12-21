import { useEffect, useState } from "react";
import HelplineStrip from "./components/HelplineStrip";
import CamouflageScreen from "./components/CamouflageScreen";
import Onboarding from "./components/Onboarding";
import Workspace from "./components/Workspace";

const API = "http://localhost:8080/api";

const DEFAULT_PROFILE = {
  language: "English",
  dialectLabel: "English",
  mode: "WORKSPACE",
  areaType: "urban",
  ageGroup: "26_45",
  workRole: "salaried",
  topic: "general",
  simpleLanguage: false
};

function createThreadId() {
  return `thread-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`;
}

export default function App() {
  const [threadId, setThreadId] = useState(createThreadId);
  const [helplines, setHelplines] = useState([]);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [stage, setStage] = useState("onboarding");
  const [camouflaged, setCamouflaged] = useState(false);

  useEffect(() => {
    fetch(`${API}/helplines`)
      .then((r) => r.json())
      .then((d) => {
        const pinned = Array.isArray(d) ? d.slice(0, 3) : d.pinned || [];
        setHelplines(pinned);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setCamouflaged(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleNewChat = () => {
    setThreadId(createThreadId());
  };

  return (
    <div className="app-shell">
      <HelplineStrip helplines={helplines} onQuickExit={() => setCamouflaged(true)} />
      {camouflaged ? (
        <CamouflageScreen onRestore={() => setCamouflaged(false)} />
      ) : stage === "onboarding" ? (
        <Onboarding
          profile={profile}
          onChange={setProfile}
          onComplete={() => setStage("workspace")}
        />
      ) : (
        <Workspace
          threadId={threadId}
          profile={profile}
          onChangeProfile={setProfile}
          onNewChat={handleNewChat}
          onSelectThread={setThreadId}
          onResetSetup={() => setStage("onboarding")}
        />
      )}
    </div>
  );
}