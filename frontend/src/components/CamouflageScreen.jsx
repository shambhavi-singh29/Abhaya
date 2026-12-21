import { useState } from "react";

export default function CamouflageScreen({ onRestore }) {
  const [input, setInput] = useState("12 * 8");
  const [result, setResult] = useState("96");

  const calculate = (e) => {
    e.preventDefault();
    try {
      const safe = input.replace(/[^0-9+\-*/().\s]/g, "");
      setResult(String(Function(`"use strict"; return (${safe})`)()));
    } catch {
      setResult("Error");
    }
  };

  return (
    <div className="container">
      <div className="card">
        <h2>Study Notes & Quick Calculator</h2>
        <form onSubmit={calculate} style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} />
          <button type="submit" className="btn-primary">Calc</button>
        </form>
        <p><strong>Result:</strong> {result}</p>
        <button type="button" onClick={onRestore} style={{ marginTop: 16 }}>
          Return to Abhaya
        </button>
      </div>
    </div>
  );
}