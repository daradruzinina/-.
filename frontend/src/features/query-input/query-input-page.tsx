import React, { useState } from "react";
import { QueryTextInput } from "./components/query-text-input";
import { SubmitQueryButton } from "./components/submit-query-button";
import { VoiceInputButton } from "./components/voice-input-button";
import type { QueryInputState } from "./query-input-state";
import { parseQueryRemote } from "../query-understanding/parse-query-remote";
import { parseQuery } from "../query-understanding/query-parser";
import { submitQuery } from "./services/query-submit";

export function QueryInputPage() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<QueryInputState>("idle");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const normalizedQuery = query.trim();
  const isSubmitDisabled = normalizedQuery.length === 0;

  const handleSubmit = async () => {
    if (isSubmitDisabled) {
      return;
    }

    const remote = await parseQueryRemote(normalizedQuery);
    const parsed = remote === null ? parseQuery(normalizedQuery) : remote;
    console.log("Исходный текст:", normalizedQuery);
    console.log("Распарсенный объект:", parsed);

    submitQuery(normalizedQuery);
    setVoiceError(null);
    setState("ready");
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (state === "error") {
      setState("idle");
    }
    if (voiceError) {
      setVoiceError(null);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "32px 16px",
        backgroundColor: "#f7f8fa",
        boxSizing: "border-box",
      }}
    >
      <section
        style={{
          maxWidth: "760px",
          margin: "0 auto",
          backgroundColor: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "24px",
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.04)",
        }}
      >
        <h1 style={{ margin: "0 0 8px", fontSize: "28px" }}>Поиск мест</h1>
        <p style={{ margin: "0 0 16px", color: "#4b5563" }}>
          Опишите, какое место хотите найти.
        </p>
      <QueryTextInput value={query} onChange={handleQueryChange} />
        <div
          style={{
            display: "flex",
            gap: "12px",
            marginTop: "12px",
            alignItems: "center",
          }}
        >
          <VoiceInputButton
            onListening={() => {
              setVoiceError(null);
              setState("listening");
            }}
            onTranscribing={() => setState("transcribing")}
            onReady={(text) => {
              setQuery(text);
              setVoiceError(null);
              setState("ready");
            }}
            onError={(message) => {
              setVoiceError(message);
              setState("error");
            }}
          />
          <SubmitQueryButton disabled={isSubmitDisabled} onClick={handleSubmit} />
        </div>
        <p style={{ margin: "14px 0 0", color: "#6b7280" }}>Состояние: {state}</p>
        {voiceError ? (
          <p style={{ margin: "8px 0 0", color: "#b42318" }}>{voiceError}</p>
        ) : null}
      </section>
    </main>
  );
}
