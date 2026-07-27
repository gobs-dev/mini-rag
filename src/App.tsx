"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { embed, type ProgressInfo } from "./lib/embeddings";
import { cosineSimilarity } from "./lib/similarity";
import VectorGlyph from "./components/VectorGlyph";
import VectorMap from "./components/VectorMap";
import {
  type Doc,
  getAllDocs,
  putDoc,
  deleteDocFromDB,
  clearAllDocs,
} from "./lib/db";

type Result = {
  doc: Doc;
  score: number;
};

const EXAMPLES = [
  "The Eiffel Tower was completed in Paris in 1889 as the entrance arch for the World's Fair.",
  "Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen.",
  "A supermoto is a motorcycle built for both tarmac cornering and light off-road use.",
  "PostgreSQL supports a pgvector extension for storing and querying embedding vectors.",
  "The Indonesian rupiah is the official currency of Indonesia.",
  "Sea otters hold hands while sleeping so they don't drift apart in the water.",
];

type ModelStatus = "idle" | "loading" | "ready";

export default function Home() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [docInput, setDocInput] = useState("");
  const [query, setQuery] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [queryVector, setQueryVector] = useState<number[] | null>(null);

  const [modelStatus, setModelStatus] = useState<ModelStatus>("idle");
  const [loadPct, setLoadPct] = useState(0);
  const [busy, setBusy] = useState<"doc" | "query" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const idCounter = useRef(0);

  // Load documents from IndexedDB on mount
  useEffect(() => {
    const loadDocs = async () => {
      try {
        const savedDocs = await getAllDocs();
        setDocs(savedDocs);
        if (savedDocs.length > 0) {
          const ids = savedDocs
            .map((d) => parseInt(d.id.replace("d", ""), 10))
            .filter((num) => !isNaN(num));
          if (ids.length > 0) {
            idCounter.current = Math.max(...ids);
          }
        }
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Failed to load documents from database.",
        );
      }
    };
    loadDocs();
  }, []);

  const onProgress = useCallback((p: ProgressInfo) => {
    if (p.status === "progress" && typeof p.progress === "number") {
      setLoadPct(Math.round(p.progress));
    }
    if (p.status === "ready" || p.status === "done") {
      setModelStatus("ready");
    }
  }, []);

  // Preload the model on mount
  useEffect(() => {
    const preloadModel = async () => {
      setModelStatus("loading");
      try {
        await embed("", onProgress);
        setModelStatus("ready");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load model.");
        setModelStatus("idle");
      }
    };
    preloadModel();
  }, [onProgress]);

  const ensureModelLoading = async () => {
    if (modelStatus === "idle") setModelStatus("loading");
  };

  const handleAddDoc = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setError(null);
    setBusy("doc");
    await ensureModelLoading();
    try {
      const vec = await embed(trimmed, onProgress);
      setModelStatus("ready");
      idCounter.current += 1;
      const doc: Doc = {
        id: `d${idCounter.current}`,
        text: trimmed,
        embedding: vec,
      };
      await putDoc(doc);
      setDocs((prev) => [...prev, doc]);
      setDocInput("");
      setResults(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to embed document.");
    } finally {
      setBusy(null);
    }
  };

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed || docs.length === 0) return;
    setError(null);
    setBusy("query");
    await ensureModelLoading();
    try {
      const qVec = await embed(trimmed, onProgress);
      setModelStatus("ready");
      setQueryVector(qVec);
      setSearchedQuery(trimmed);
      const scored = docs
        .map((doc) => ({ doc, score: cosineSimilarity(qVec, doc.embedding) }))
        .sort((a, b) => b.score - a.score);
      setResults(scored);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to embed query.");
    } finally {
      setBusy(null);
    }
  };

  const removeDoc = async (id: string) => {
    setError(null);
    try {
      await deleteDocFromDB(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      setResults(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete document.");
    }
  };

  const loadExamples = () => {
    setError(null);
    (async () => {
      for (const text of EXAMPLES) {
        await handleAddDoc(text);
      }
    })();
  };

  const clearCorpus = async () => {
    setError(null);
    try {
      await clearAllDocs();
      setDocs([]);
      setResults(null);
      setQueryVector(null);
      setSearchedQuery("");
      idCounter.current = 0;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to clear database.");
    }
  };

  return (
    <div className="min-h-screen field-grid">
      <div className="mx-auto max-w-6xl px-6 py-16">
        {/* Header */}
        <header className="mb-14">
          <div
            className="text-xs tracking-[0.2em] uppercase mb-3"
            style={{ color: "var(--signal)", fontFamily: "var(--font-mono)" }}
          >
            01 · embed &nbsp;→&nbsp; 02 · store &nbsp;→&nbsp; 03 · compare
          </div>
          <h1
            className="text-4xl sm:text-5xl font-medium tracking-tight mb-4"
            style={{ fontFamily: "var(--font-display)", color: "var(--ink)" }}
          >
            Semantic Search Lab
          </h1>
          <p className="leading-relaxed" style={{ color: "var(--ink-dim)" }}>
            Type in your own sentences, they&rsquo;re embedded right here in
            your browser, then ask a question in plain language to see which
            ones are closest in meaning &mdash; not just closest in wording.
          </p>
        </header>

        {/* Two Column Layout on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Input and Search */}
          <div className="lg:col-span-7 space-y-12">
            {/* Model status */}
            {modelStatus !== "ready" &&
              (busy !== null || modelStatus === "loading") && (
                <div
                  className="mb-8 rounded-md px-4 py-3 text-sm flex items-center gap-3"
                  style={{
                    background: "var(--panel)",
                    border: "1px solid var(--rule)",
                    color: "var(--ink-dim)",
                  }}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full animate-pulse"
                    style={{ background: "var(--drift)" }}
                  />
                  <span style={{ fontFamily: "var(--font-mono)" }}>
                    downloading all-MiniLM-L6-v2 (~30MB, cached after first
                    load)&nbsp;
                    {loadPct > 0 ? `${loadPct}%` : "…"}
                  </span>
                </div>
              )}

            {error && (
              <div
                className="mb-8 rounded-md px-4 py-3 text-sm"
                style={{
                  background: "rgba(255,138,122,0.08)",
                  border: "1px solid var(--danger)",
                  color: "var(--danger)",
                }}
              >
                {error}
              </div>
            )}

            {/* Corpus */}
            <section className="mb-14">
              <div className="flex items-baseline justify-between mb-3">
                <h2
                  className="text-sm tracking-[0.15em] uppercase"
                  style={{
                    color: "var(--ink-dim)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  Corpus &nbsp;
                  <span style={{ color: "var(--ink)" }}>({docs.length})</span>
                </h2>
                <div className="flex gap-4">
                  {docs.length > 0 && (
                    <button
                      onClick={clearCorpus}
                      className="text-xs underline underline-offset-4"
                      style={{
                        color: "var(--danger)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      clear corpus
                    </button>
                  )}
                  {docs.length === 0 && (
                    <button
                      onClick={loadExamples}
                      className="text-xs underline underline-offset-4"
                      style={{
                        color: "var(--signal)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      load 6 example sentences
                    </button>
                  )}
                </div>
              </div>

              <div
                className="rounded-md p-4 mb-3"
                style={{
                  background: "var(--panel)",
                  border: "1px solid var(--rule)",
                }}
              >
                <textarea
                  value={docInput}
                  onChange={(e) => setDocInput(e.target.value)}
                  placeholder="Add a sentence or short paragraph to the corpus…"
                  rows={3}
                  className="w-full bg-transparent outline-none resize-none placeholder:opacity-40"
                  style={{
                    color: "var(--ink)",
                    fontFamily: "var(--font-body)",
                  }}
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => handleAddDoc(docInput)}
                    disabled={!docInput.trim() || busy === "doc"}
                    className="text-sm px-4 py-1.5 rounded-md transition-opacity disabled:opacity-30"
                    style={{
                      background: "var(--signal)",
                      color: "#04211d",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {busy === "doc" ? "embedding…" : "+ embed & add"}
                  </button>
                </div>
              </div>

              <ul className="space-y-2">
                {docs.map((doc) => (
                  <li
                    key={doc.id}
                    className="group rounded-md px-4 py-3 flex items-start gap-4"
                    style={{
                      background: "var(--panel-raised)",
                      border: "1px solid var(--rule)",
                    }}
                  >
                    <VectorGlyph
                      vector={doc.embedding}
                      className="mt-1 shrink-0"
                    />
                    <p
                      className="flex-1 text-sm leading-relaxed"
                      style={{ color: "var(--ink)" }}
                    >
                      {doc.text}
                    </p>
                    <button
                      onClick={() => removeDoc(doc.id)}
                      className="text-xs opacity-0 group-hover:opacity-60 hover:opacity-100 transition-opacity shrink-0"
                      style={{
                        color: "var(--danger)",
                        fontFamily: "var(--font-mono)",
                      }}
                      aria-label="Remove"
                    >
                      remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Query */}
            <section>
              <h2
                className="text-sm tracking-[0.15em] uppercase mb-3"
                style={{
                  color: "var(--ink-dim)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                Query
              </h2>
              <div className="flex gap-2 mb-6">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder={
                    docs.length === 0
                      ? "Add at least one document to the corpus first…"
                      : "Ask something related in your own words…"
                  }
                  disabled={docs.length === 0}
                  className="flex-1 rounded-md px-4 py-2.5 outline-none placeholder:opacity-40 disabled:opacity-40"
                  style={{
                    background: "var(--panel)",
                    border: "1px solid var(--rule)",
                    color: "var(--ink)",
                  }}
                />
                <button
                  onClick={handleSearch}
                  disabled={
                    !query.trim() || docs.length === 0 || busy === "query"
                  }
                  className="text-sm px-5 py-2.5 rounded-md disabled:opacity-30"
                  style={{
                    background: "var(--drift)",
                    color: "#1c1230",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {busy === "query" ? "searching…" : "search"}
                </button>
              </div>

              {results && queryVector && (
                <div>
                  <div
                    className="flex items-center gap-3 mb-4 text-xs"
                    style={{
                      color: "var(--ink-dim)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <span>query vector</span>
                    <VectorGlyph vector={queryVector} />
                  </div>
                  <ul className="space-y-2">
                    {results.map(({ doc, score }) => {
                      const pct =
                        Math.max(0, Math.min(1, (score + 1) / 2)) * 100; // cosine in [-1,1] -> [0,100]
                      return (
                        <li
                          key={doc.id}
                          className="rounded-md px-4 py-3"
                          style={{
                            background: "var(--panel-raised)",
                            border: "1px solid var(--rule)",
                          }}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className="text-xs"
                              style={{
                                color: "var(--signal)",
                                fontFamily: "var(--font-mono)",
                              }}
                            >
                              {score.toFixed(4)}
                            </span>
                            <VectorGlyph vector={doc.embedding} dims={24} />
                          </div>
                          <p
                            className="text-sm leading-relaxed mb-2"
                            style={{ color: "var(--ink)" }}
                          >
                            {doc.text}
                          </p>
                          <div
                            className="h-1 rounded-full overflow-hidden"
                            style={{ background: "var(--rule)" }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                background: "var(--signal)",
                              }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Visualization */}
          <div className="lg:col-span-5 lg:sticky lg:top-16">
            <VectorMap
              docs={docs}
              queryVector={queryVector}
              queryString={searchedQuery}
            />
          </div>
        </div>

        <footer
          className="mt-20 pt-6 text-xs leading-relaxed"
          style={{
            borderTop: "1px solid var(--rule)",
            color: "var(--ink-dim)",
            fontFamily: "var(--font-mono)",
          }}
        >
          model: Xenova/all-MiniLM-L6-v2 (384 dims) · runs on-device via
          transformers.js · similarity: cosine
        </footer>
      </div>
    </div>
  );
}
