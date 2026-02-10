"use client";

import { useState } from "react";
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
    tips: [
      "Intenta un encuadre más claro",
      "Reduce elementos en el fondo",
      "Asegura que el sujeto sea reconocible",
    ],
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
      .filter((r) => r.level !== "bad") // 🔴 excluidas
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
            <p>Revisión automática para uso en comunicación</p>
          </div>

          {/* DARK MODE */}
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

        {/* INPUT */}
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => {
            setFiles([...e.target.files]);
            setResults([]);
          }}
        />

        {files.length > 0 && (
          <button onClick={analyzeImages} style={S.btn} disabled={loading}>
            {loading ? "Evaluando imágenes…" : "Evaluar imágenes"}
          </button>
        )}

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

                <h3 style={{ marginTop: 10 }}>{f.title}</h3>
                <p style={S.message}>{f.message}</p>

                <ul style={S.tips}>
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

/* ================= EVALUACIÓN INTERNA ================= */

function evaluateImage(lm) {
  const nose = lm[1];
  let score = 0;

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
    display: "flex",
    justifyContent: "center",
    background: dark ? "#020617" : "#f4f6f9",
    color: dark ? "#e5e7eb" : "#020617",
  }),

  container: { maxWidth: 1100, width: "100%", padding: 30 },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },

  themeSwitch: { display: "flex", alignItems: "center", gap: 8 },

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

  btn: {
    display: "block",
    margin: "24px auto",
    padding: "14px 28px",
    background: "#2563eb",
    color: "#fff",
    borderRadius: 12,
    border: 0,
    fontSize: 16,
    cursor: "pointer",
  },

  grid: {
    marginTop: 30,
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
    fontSize: 18,
    color: "#020617",
  },

  message: { fontSize: 14, opacity: 0.9 },

  tips: { marginTop: 10, fontSize: 14 },

  footerNote: {
    marginTop: 12,
    fontSize: 12,
    opacity: 0.7,
    fontStyle: "italic",
  },
};
