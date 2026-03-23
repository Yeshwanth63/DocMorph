import React, { useState, useCallback, useRef, useEffect } from "react";

// ── Change this if your Flask backend runs on a different port ──
const API_URL = "http://localhost:5000";

// ────────────────────────────────────────────────────────────────
// Particle canvas background
// ────────────────────────────────────────────────────────────────
function useParticles(canvasRef) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId;
    const particles = [];

    const resize = () => {
      canvas.width = canvas.offsetWidth * 2;
      canvas.height = canvas.offsetHeight * 2;
      ctx.scale(2, 2);
    };
    resize();
    window.addEventListener("resize", resize);

    class Particle {
      constructor() { this.reset(); }
      reset() {
        this.x = Math.random() * (canvas.width / 2);
        this.y = Math.random() * (canvas.height / 2);
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.speedY = (Math.random() - 0.5) * 0.4;
        this.opacity = Math.random() * 0.3 + 0.1;
      }
      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        if (this.x < 0 || this.x > canvas.width / 2) this.speedX *= -1;
        if (this.y < 0 || this.y > canvas.height / 2) this.speedY *= -1;
      }
      draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(99, 102, 241, ${this.opacity})`;
        ctx.fill();
      }
    }

    for (let i = 0; i < 60; i++) particles.push(new Particle());

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width / 2, canvas.height / 2);
      particles.forEach((p) => { p.update(); p.draw(); });
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 100) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(99, 102, 241, ${0.08 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
      animId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [canvasRef]);
}

// ────────────────────────────────────────────────────────────────
// SVG Icons
// ────────────────────────────────────────────────────────────────
const UploadIcon = () => (
  <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 32V12M24 12L16 20M24 12L32 20" />
    <path d="M8 32V38C8 39.1 8.9 40 10 40H38C39.1 40 40 39.1 40 38V32" />
  </svg>
);

const PdfIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <rect x="3" y="2" width="22" height="24" rx="3" fill="#DC2626" fillOpacity="0.12" stroke="#DC2626" strokeWidth="1.2" />
    <text x="14" y="17" textAnchor="middle" fill="#DC2626" fontSize="7" fontWeight="700" fontFamily="system-ui">PDF</text>
  </svg>
);

const WordIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <rect x="3" y="2" width="22" height="24" rx="3" fill="#2563EB" fillOpacity="0.12" stroke="#2563EB" strokeWidth="1.2" />
    <text x="14" y="17" textAnchor="middle" fill="#2563EB" fontSize="6" fontWeight="700" fontFamily="system-ui">DOC</text>
  </svg>
);

const CheckIcon = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
    <circle cx="11" cy="11" r="10" fill="#10B981" fillOpacity="0.15" stroke="#10B981" strokeWidth="1.2" />
    <path d="M7 11.5L9.5 14L15 8" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SpinnerIcon = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="spinner">
    <circle cx="11" cy="11" r="9" stroke="#6366F1" strokeWidth="2" strokeDasharray="40 20" strokeLinecap="round" />
  </svg>
);

const ArrowIcon = () => (
  <svg width="20" height="14" viewBox="0 0 20 14" fill="none" style={{ margin: "0 4px" }}>
    <path d="M2 7H18M18 7L12 1M18 7L12 13" stroke="#6366F1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 3V12M9 12L5 8M9 12L13 8" />
    <path d="M3 14H15" />
  </svg>
);

// ────────────────────────────────────────────────────────────────
// Main App Component
// ────────────────────────────────────────────────────────────────
function App() {
  const [state, setState] = useState("idle"); // idle | converting | done | error
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [downloadName, setDownloadName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef(null);
  const canvasRef = useRef(null);

  useParticles(canvasRef);

  // Progress simulation during conversion
  useEffect(() => {
    if (state !== "converting") return;
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 90) { clearInterval(interval); return 90; }
        return p + Math.random() * 12;
      });
    }, 300);
    return () => clearInterval(interval);
  }, [state]);

  // Clean up blob URLs on unmount
  useEffect(() => {
    return () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); };
  }, [downloadUrl]);

  const handleFile = useCallback((f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file.");
      setState("error");
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      setError("File too large. Maximum size is 50 MB.");
      setState("error");
      return;
    }
    setFile(f);
    setError("");
    setState("converting");
    convertFile(f);
  }, []);

  const convertFile = async (f) => {
    const formData = new FormData();
    formData.append("file", f);

    try {
      const res = await fetch(`${API_URL}/convert`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Server error (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const baseName = f.name.replace(/\.pdf$/i, "");
      setDownloadUrl(url);
      setDownloadName(`${baseName}.docx`);
      setProgress(100);
      setTimeout(() => setState("done"), 400);
    } catch (e) {
      if (e.message.includes("Failed to fetch") || e.message.includes("NetworkError")) {
        setError("Cannot connect to the server. Make sure the Flask backend is running on " + API_URL);
      } else {
        setError(e.message || "Something went wrong during conversion.");
      }
      setState("error");
    }
  };

  const reset = () => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setState("idle");
    setFile(null);
    setError("");
    setDownloadUrl(null);
    setDownloadName("");
    setProgress(0);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer?.files?.[0];
    handleFile(f);
  }, [handleFile]);

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const progressLabel =
    progress < 30 ? "Uploading and scanning PDF…" :
    progress < 70 ? "Extracting content & tables…" :
                     "Building Word document…";

  return (
    <div style={S.root}>
      <canvas ref={canvasRef} style={S.canvas} />
      <style>{keyframes}</style>

      <div style={S.container}>
        {/* ── Header ── */}
        <div style={S.header}>
          <div style={S.logoRow}>
            <div style={S.logoBadge}>
              <PdfIcon /> <ArrowIcon /> <WordIcon />
            </div>
          </div>
          <h1 style={S.title}>PDF → Word</h1>
          <p style={S.subtitle}>
            Convert your PDF documents to editable Word files.<br />
            Layout, tables, images, and formatting — all preserved.
          </p>
        </div>

        {/* ── Main Card ── */}
        <div style={S.card}>

          {/* IDLE — Dropzone */}
          {state === "idle" && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              style={{ ...S.dropzone, ...(dragOver ? S.dropzoneActive : {}) }}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => handleFile(e.target.files?.[0])}
                style={{ display: "none" }}
              />
              <div style={S.uploadIconWrap}><UploadIcon /></div>
              <p style={S.dropText}>
                <span style={S.dropTextBold}>Click to upload</span> or drag and drop
              </p>
              <p style={S.dropHint}>PDF files up to 50 MB</p>
            </div>
          )}

          {/* CONVERTING — Progress */}
          {state === "converting" && file && (
            <div style={S.progressArea}>
              <div style={S.fileRow}>
                <PdfIcon />
                <div style={S.fileInfo}>
                  <span style={S.fileName}>{file.name}</span>
                  <span style={S.fileSize}>{formatSize(file.size)}</span>
                </div>
                <SpinnerIcon />
              </div>
              <div style={S.progressBarOuter}>
                <div style={{ ...S.progressBarInner, width: `${Math.min(progress, 100)}%` }} />
              </div>
              <p style={S.progressText}>{progressLabel}</p>
            </div>
          )}

          {/* DONE — Download */}
          {state === "done" && file && (
            <div style={S.doneArea}>
              <div style={S.doneIconWrap}><CheckIcon /></div>
              <p style={S.doneTitle}>Conversion Complete!</p>
              <div style={{ ...S.fileRow, justifyContent: "center" }}>
                <WordIcon />
                <div style={S.fileInfo}>
                  <span style={S.fileName}>{downloadName}</span>
                  <span style={S.fileSize}>Ready for download</span>
                </div>
              </div>
              <a href={downloadUrl} download={downloadName} style={S.downloadBtn}>
                <DownloadIcon /> Download .docx
              </a>
              <button onClick={reset} style={S.resetBtn}>Convert another file</button>
            </div>
          )}

          {/* ERROR */}
          {state === "error" && (
            <div style={S.errorArea}>
              <div style={S.errorIconWrap}>
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                  <circle cx="14" cy="14" r="12" fill="#FEE2E2" stroke="#EF4444" strokeWidth="1.2" />
                  <path d="M14 9V15" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="14" cy="18.5" r="1.2" fill="#EF4444" />
                </svg>
              </div>
              <p style={S.errorTitle}>Conversion Failed</p>
              <p style={S.errorMsg}>{error}</p>
              <button onClick={reset} style={S.retryBtn}>Try again</button>
            </div>
          )}
        </div>

        {/* ── Footer Tags ── */}
        <div style={S.footer}>
          <div style={S.featureRow}>
            {["No data stored", "Tables preserved", "Images extracted", "50 MB max"].map(
              (txt, i) => (
                <span key={i} style={S.featureTag}>{txt}</span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;

// ────────────────────────────────────────────────────────────────
// Keyframes
// ────────────────────────────────────────────────────────────────
const keyframes = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;1,9..40,400&family=Space+Mono:wght@400;700&display=swap');

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
}

.spinner { animation: spin 1s linear infinite; }
`;

// ────────────────────────────────────────────────────────────────
// Inline Styles
// ────────────────────────────────────────────────────────────────
const S = {
  root: {
    minHeight: "100vh",
    background: "linear-gradient(145deg, #0f0f1a 0%, #15152a 40%, #1a1030 100%)",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "'DM Sans', system-ui, sans-serif",
    position: "relative", overflow: "hidden", padding: 24,
  },
  canvas: {
    position: "absolute", inset: 0, width: "100%", height: "100%",
    pointerEvents: "none", opacity: 0.6,
  },
  container: {
    position: "relative", zIndex: 1, width: "100%", maxWidth: 520,
    animation: "fadeInUp 0.6s ease-out",
  },
  header: { textAlign: "center", marginBottom: 32 },
  logoRow: { display: "flex", justifyContent: "center", marginBottom: 18 },
  logoBadge: {
    display: "inline-flex", alignItems: "center", gap: 2,
    background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 14, padding: "10px 18px", backdropFilter: "blur(8px)",
  },
  title: {
    fontFamily: "'Space Mono', monospace", fontSize: 32, fontWeight: 700,
    color: "#fff", margin: "0 0 8px", letterSpacing: "-0.5px",
  },
  subtitle: {
    fontSize: 14, color: "rgba(255,255,255,0.45)", margin: 0, lineHeight: 1.6,
  },
  card: {
    background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: 20, padding: 32, backdropFilter: "blur(16px)",
  },
  dropzone: {
    border: "2px dashed rgba(99,102,241,0.25)", borderRadius: 16,
    padding: "48px 24px", textAlign: "center", cursor: "pointer",
    transition: "all 0.25s ease", background: "rgba(99,102,241,0.03)",
  },
  dropzoneActive: {
    borderColor: "#6366F1", background: "rgba(99,102,241,0.08)",
    transform: "scale(1.01)",
  },
  uploadIconWrap: { color: "rgba(99,102,241,0.7)", marginBottom: 16 },
  dropText: { color: "rgba(255,255,255,0.7)", fontSize: 14, margin: "0 0 6px" },
  dropTextBold: { color: "#818CF8", fontWeight: 600, cursor: "pointer" },
  dropHint: { color: "rgba(255,255,255,0.3)", fontSize: 12, margin: 0 },
  progressArea: { animation: "fadeInUp 0.4s ease-out" },
  fileRow: { display: "flex", alignItems: "center", gap: 12, marginBottom: 18 },
  fileInfo: { flex: 1, display: "flex", flexDirection: "column", gap: 2 },
  fileName: {
    color: "#fff", fontSize: 14, fontWeight: 500,
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 300,
  },
  fileSize: { color: "rgba(255,255,255,0.35)", fontSize: 12 },
  progressBarOuter: {
    width: "100%", height: 6, borderRadius: 3,
    background: "rgba(255,255,255,0.06)", overflow: "hidden", marginBottom: 12,
  },
  progressBarInner: {
    height: "100%", borderRadius: 3,
    background: "linear-gradient(90deg, #6366F1, #818CF8)",
    transition: "width 0.3s ease",
  },
  progressText: { color: "rgba(255,255,255,0.4)", fontSize: 12, textAlign: "center", margin: 0 },
  doneArea: { textAlign: "center", animation: "fadeInUp 0.4s ease-out" },
  doneIconWrap: { marginBottom: 12 },
  doneTitle: {
    color: "#10B981", fontSize: 18, fontWeight: 600, margin: "0 0 18px",
    fontFamily: "'Space Mono', monospace",
  },
  downloadBtn: {
    display: "inline-flex", alignItems: "center", gap: 8,
    background: "linear-gradient(135deg, #6366F1, #4F46E5)", color: "#fff",
    border: "none", borderRadius: 12, padding: "14px 28px", fontSize: 15,
    fontWeight: 600, cursor: "pointer", textDecoration: "none", marginTop: 20,
    transition: "transform 0.15s, box-shadow 0.15s",
    boxShadow: "0 4px 20px rgba(99,102,241,0.3)", fontFamily: "'DM Sans', system-ui",
  },
  resetBtn: {
    display: "block", margin: "14px auto 0", background: "none", border: "none",
    color: "rgba(255,255,255,0.4)", fontSize: 13, cursor: "pointer",
    fontFamily: "'DM Sans', system-ui", textDecoration: "underline", textUnderlineOffset: 3,
  },
  errorArea: { textAlign: "center", animation: "fadeInUp 0.4s ease-out" },
  errorIconWrap: { marginBottom: 12 },
  errorTitle: {
    color: "#EF4444", fontSize: 18, fontWeight: 600, margin: "0 0 6px",
    fontFamily: "'Space Mono', monospace",
  },
  errorMsg: { color: "rgba(255,255,255,0.5)", fontSize: 13, margin: "0 0 18px" },
  retryBtn: {
    background: "rgba(239,68,68,0.12)", color: "#F87171",
    border: "1px solid rgba(239,68,68,0.25)", borderRadius: 10,
    padding: "10px 24px", fontSize: 14, cursor: "pointer",
    fontFamily: "'DM Sans', system-ui", fontWeight: 500,
  },
  footer: { marginTop: 24, textAlign: "center" },
  featureRow: { display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8 },
  featureTag: {
    display: "inline-block", padding: "5px 12px", borderRadius: 20,
    background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)",
    color: "rgba(255,255,255,0.35)", fontSize: 11, fontWeight: 500, letterSpacing: "0.3px",
  },
};
