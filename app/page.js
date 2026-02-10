"use client";

import { useState, useRef } from "react";
import { FaceMesh } from "@mediapipe/face_mesh";
import JSZip from "jszip";
import { saveAs } from "file-saver";

/* ================= TEXTOS ================= */

const FEEDBACK = {
  good: {
    title: "Imagen lista para comunicación",
    message:
      "La imagen se percibe clara, equilibrada y adecuada para su uso en comunicación.",
    tips: ["Buen encuadre general"],
    color: "#22c55e",
    emoji: "🟢",
  },
  ok: {
    title: "Imagen utilizable",
    message:
      "La imagen puede utilizarse, aunque pequeños ajustes podrían mejorar su impacto visual.",
    tips: ["Revisa el encuadre general", "Evita elementos que distraigan"],
    color: "#facc15",
    emoji: "🟡",
  },
  bad: {
    title: "Imagen no recomendada",
    message:
      "La imagen presenta problemas visuales que dificultan su uso en comunicación.",
    tips: ["Intenta una nueva toma con mayor claridad visual"],
    color: "#ef4444",
    emoji: "🔴",
  },
};

const FOOTER_MESSAGE =
  "Para dudas sobre imagen, contactar a Departamento de Cultura y Gestión del Talento.";

/* ================= PAGE ================= */

export default function Page() {
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(true);
  const inputRef = useRef(null);

  async function analyzeImages() {
    setLoading(true);
    const analyzed = [];

    for (const file of files) {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      await img.decode();

      const mesh = new FaceMesh({
        locateFile: (f) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${f}`,
      });

      mesh.setOptions({ maxNumFaces: 1, refineLandmarks: true });

      let landmarks = null;
      mesh.onResults((r) => {
        if (r.multiFaceLandmarks?.length)
          landmarks = r.multiFaceLandmarks[0];
      });

      await mesh.send({ image: img });

      const evaluation = landmarks
        ? evaluateImage(landmarks)
        : { level: "bad" };

      analyzed.push({
        file,
        preview: img.src,
        level: evaluation.level,
      });
    }

    setResults(analyzed);
    setLoading(false);
  }

  async function exportZip() {
    const zip = new JSZip();
    const folder = zip.folder("imagenes_aprobadas");

    results
      .filter((r) => r.level !== "bad")
      .forEach((r) => folder.file(r.file.name, r.file));

    saveAs(await zip.generateAsync({ type: "blob" }), "imagenes_aprobadas.zip");
  }

  return (
    <main style={S.page(dark)}>
      <div style={S.container}>
        {/* HEADER */}
        <header style={S.header}>
          <div>
            <h1>Evaluación Visual de Imágenes</h1>
            <p>Herramienta de apoyo para uso institucional</p>
          </div>

          <div style={S.themeSwitch}>
            <span>{dark ? "🌙" : "☀️"}</span>
            <div
              style={{
                ...S.switch,
                background: dark ? "#2563eb" : "#cbd5f5",
              }}
              onClick={() => setDark((v) => !v)}
            >
              <div
                style={{
                  ...S.knob,
                  transform: dark
                    ? "translateX(22px)"
                    : "translateX(0)",
                  background: dark ? "#020617" : "#fff",
                }}
              />
            </div>
          </div>
        </header>

        {/* HERO */}
        <section style={S.hero(dark)}>
          <h2>¿Cómo funciona?</h2>
          <p>
            Este sistema revisa automáticamente las imágenes para determinar si
            son adecuadas para su uso en comunicación interna o externa.
          </p>

          <div style={S.semaforo}>
            <span>🟢 Apta para comunicación</span>
            <span>🟡 Utilizable con criterio</span>
            <span>🔴 No recomendada</span>
          </div>

          <button
            style={S.selectBtn}
            onClick={() => inputRef.current.click()}
          >
            Seleccionar imágenes
          </button>

          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*"
            hidden
            onChange={(e) => {
              setFiles([...e.target.files]);
              setResults([]);
            }}
          />

          {files.length > 0 && (
            <button
              onClick={analyzeImages}
              style={S.btn}
              disabled={loading}
            >
              {loading ? "Evaluando imágenes…" : "Evaluar imágenes"}
            </button>
          )}
        </section>

        {/* RESULTADOS */}
        <section style={S.grid}>
          {results.map((r) => {
            const f = FEEDBACK[r.level];
            return (
              <div key={r.file.name} style={S.card(dark)}>
                <img src={r.preview} style={S.img} />
                <div style={{ ...S.badge, background: f.color }}>
                  {f.emoji}
                </div>
                <h3>{f.title}</h3>
                <p>{f.message}</p>
                <ul>
                  {f.tips.map((t, i) => (
                    <li key={i}>💡 {t}</li>
                  ))}
                </ul>
                <p style={S.footerNote}>{FOOTER_MESSAGE}</p>
              </div>
            );
          })}
        </section>

        {results.some((r) => r.level !== "bad") && (
          <button onClick={exportZip} style={S.btn}>
            Exportar imágenes aprobadas
          </button>
        )}
      </div>
    </main>
  );
}

/* ================= EVALUACIÓN ================= */

function evaluateImage(lm) {
  let score = 0;
  const nose = lm[1];

  if (
    Math.abs(nose.x - 1 / 3) < 0.1 ||
    Math.abs(nose.x - 2 / 3) < 0.1
  )
    score++;

  if (Math.abs(nose.x - 0.5) < 0.1) score++;

  const l = lm[33],
    r = lm[263];
  const angle = Math.abs(Math.atan2(r.y - l.y, r.x - l.x));
  if (angle < 0.1) score++;

  const xs = lm.map((p) => p.x);
  const ys = lm.map((p) => p.y);
  const area =
    (Math.max(...xs) - Math.min(...xs)) *
    (Math.max(...ys) - Math.min(...ys));
  if (area > 0.18) score++;

  if (score >= 3) return { level: "good" };
  if (score === 2) return { level: "ok" };
  return { level: "bad" };
}

/* ================= STYLES ================= */

const S = {
  page: (dark) => ({
    minHeight: "100vh",
    background: dark ? "#020617" : "#f4f6f9",
    color: dark ? "#e5e7eb" : "#020617",
    display: "flex",
    justifyContent: "center",
  }),

  container: { maxWidth: 1100, width: "100%", padding: 30 },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  hero: (dark) => ({
    marginTop: 30,
    padding: 30,
    borderRadius: 20,
    background: dark ? "#020617" : "#ffffff",
    border: dark ? "1px solid #1e293b" : "1px solid #e5e7eb",
    textAlign: "center",
  }),

  semaforo: {
    display: "flex",
    justifyContent: "center",
    gap: 20,
    margin: "20px 0",
    fontSize: 14,
  },

  selectBtn: {
    padding: "18px 36px",
    fontSize: 18,
    borderRadius: 14,
    border: 0,
    background: "#2563eb",
    color: "#fff",
    cursor: "pointer",
  },

  btn: {
    marginTop: 20,
    padding: "14px 28px",
    borderRadius: 12,
    border: 0,
    background: "#334155",
    color: "#fff",
    cursor: "pointer",
  },

  grid: {
    marginTop: 40,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
    gap: 20,
  },

  card: (dark) => ({
    background: dark ? "#020617" : "#ffffff",
    borderRadius: 16,
    padding: 16,
    border: dark ? "1px solid #1e293b" : "1px solid #e5e7eb",
    position: "relative",
  }),

  img: {
    width: "100%",
    height: 200,
    objectFit: "cover",
    borderRadius: 10,
  },

  badge: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  footerNote: {
    marginTop: 10,
    fontSize: 12,
    opacity: 0.7,
    fontStyle: "italic",
  },

  themeSwitch: { display: "flex", gap: 8, alignItems: "center" },

  switch: {
    width: 46,
    height: 24,
    borderRadius: 999,
    padding: 2,
    cursor: "pointer",
  },

  knob: {
    width: 20,
    height: 20,
    borderRadius: "50%",
    transition: "transform .2s",
  },
};
