"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  DEFAULT_PROJECT_ICON_CONFIG,
  PROJECT_ICON_ACCENTS,
  PROJECT_ICON_EMBLEMS,
  PROJECT_ICON_FONTS,
  PROJECT_ICON_FRAMES,
  PROJECT_ICON_INKS,
  PROJECT_ICON_PALETTES,
  PROJECT_ICON_PRESETS,
  PROJECT_ICON_TEXTURES,
  createRandomProjectIconConfig,
  getPaletteById,
  parseProjectIconConfig,
} from "./catalog";
import { ProjectIconSvg, getFramePath, renderEmblemMarkup, renderProjectIconSvgString } from "./ProjectIconSvg";
import type {
  ProjectIconConfig,
  ProjectIconFontWeight,
  ProjectIconPreviewSurface,
  ProjectIconTracking,
} from "./types";

type BuilderTab = "presets" | "frame" | "color" | "texture" | "logo";

type PreviewBackdropId =
  | "neutral"
  | "coffee-shop"
  | "outdoor"
  | "library";

export interface ProjectIconBuilderProps {
  /** Initial saved config (e.g., from database). */
  initialConfig?: ProjectIconConfig;
  /** Displayed inside the Public Project Details & OG Share preview sheet. */
  projectTitle?: string;
  projectSubtitle?: string;
  projectMeta?: string;
  /** Callback when the user clicks the Save pill. Supports async saving state. */
  onSave?: (config: ProjectIconConfig) => void | Promise<void>;
  /** Called whenever the draft config changes. */
  onChange?: (config: ProjectIconConfig) => void;
  /** Site theme tokens (Light / Sepia / Dark) inherited from DrashX shell. */
  siteTheme?: ProjectIconPreviewSurface;
  /** Offset for sticky 4:3 stage when rendered below a fixed/sticky site header. */
  stickyTopOffset?: string;
  /** Optional external saving indicator. */
  saving?: boolean;
  className?: string;
}

const SURFACE_STYLES: Record<
  ProjectIconPreviewSurface,
  {
    label: string;
    stageBg: string;
    cardBg: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    pillBg: string;
    btnBg: string;
    btnFg: string;
  }
> = {
  light: {
    label: "Light surface",
    stageBg: "#EEF2F7",
    cardBg: "#FFFFFF",
    border: "#E0E3EB",
    textPrimary: "#111827",
    textSecondary: "#5F6368",
    pillBg: "#EEF3FD",
    btnBg: "rgba(255,255,255,0.88)",
    btnFg: "#1F2937",
  },
  sepia: {
    label: "Sepia surface",
    stageBg: "#EFE7D8",
    cardBg: "#FBF7F0",
    border: "#DFD5C3",
    textPrimary: "#2D241B",
    textSecondary: "#6B5B4B",
    pillBg: "#EFE6D5",
    btnBg: "rgba(251,247,240,0.9)",
    btnFg: "#2D241B",
  },
  dark: {
    label: "Dark surface",
    stageBg: "#12151B",
    cardBg: "#1A1F28",
    border: "#2A3241",
    textPrimary: "#F3F4F6",
    textSecondary: "#9CA3AF",
    pillBg: "#243247",
    btnBg: "rgba(26,31,40,0.82)",
    btnFg: "#F3F4F6",
  },
};

const BACKDROP_OPTIONS: {
  id: PreviewBackdropId;
  label: string;
  swatch: string;
  isDarkChrome: boolean;
}[] = [
  {
    id: "neutral",
    label: "Neutral background",
    swatch: "linear-gradient(135deg, #FFFFFF 0%, #E7EDF6 100%)",
    isDarkChrome: false,
  },
  {
    id: "coffee-shop",
    label: "Coffee Shop scene",
    swatch: "radial-gradient(circle at 30% 30%, #F7C986 0%, #8A5A3C 58%, #3B2418 100%)",
    isDarkChrome: true,
  },
  {
    id: "outdoor",
    label: "Outdoor daylight scene",
    swatch: "linear-gradient(180deg, #7CC4F5 0%, #CBE8D5 58%, #5D8B5C 100%)",
    isDarkChrome: false,
  },
  {
    id: "library",
    label: "Library scene",
    swatch: "radial-gradient(circle at 50% 25%, #F0C476 0%, #6D4630 56%, #261914 100%)",
    isDarkChrome: true,
  },
];

const TABS: { id: BuilderTab; label: string }[] = [
  { id: "presets", label: "Presets" },
  { id: "frame", label: "Frame" },
  { id: "color", label: "Color" },
  { id: "texture", label: "Texture" },
  { id: "logo", label: "Logo" },
];

const QUICK_BADGES = ["VOL I", "GEN", "NEW", "ED 2", "NT"];
const QUICK_MONOGRAMS = ["GEN 1", "BRS", "NT", "DX", "ש", "Ω"];

/**
 * Lightweight inline SVG blurred scene layers for the 16:9 preview stage.
 * Zero external images, instant load, crisp vector hero icon on top.
 */
function BlurredSceneBackdrop({ backdrop, siteTheme }: { backdrop: PreviewBackdropId; siteTheme: ProjectIconPreviewSurface }) {
  if (backdrop === "coffee-shop") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            "linear-gradient(160deg, #3A261B 0%, #5D3C29 45%, #2D1D14 100%)",
        }}
      >
        <svg
          viewBox="0 0 800 450"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full scale-110"
          style={{ filter: "blur(18px)" }}
        >
          {/* Warm pendant lamps & bokeh */}
          <circle cx="150" cy="70" r="85" fill="#F8C87A" opacity="0.52" />
          <circle cx="645" cy="95" r="105" fill="#F5B869" opacity="0.46" />
          <circle cx="410" cy="55" r="70" fill="#FFE2A8" opacity="0.34" />
          <circle cx="290" cy="180" r="36" fill="#F6D59D" opacity="0.35" />
          <circle cx="535" cy="210" r="46" fill="#E6A964" opacity="0.28" />
          {/* Window daylight sliver */}
          <rect x="60" y="90" width="120" height="220" rx="18" fill="#EEDDC2" opacity="0.22" />
          {/* Cafe wood counter & espresso bar */}
          <rect x="-20" y="315" width="840" height="160" fill="#2A1911" opacity="0.88" />
          <rect x="-20" y="310" width="840" height="16" fill="#8C5E3C" opacity="0.55" />
          {/* Soft mug / carafe silhouettes */}
          <rect x="190" y="255" width="54" height="58" rx="12" fill="#E7D6BE" opacity="0.42" />
          <rect x="575" y="230" width="66" height="82" rx="10" fill="#3D2619" opacity="0.72" />
          <circle cx="400" cy="225" r="120" fill="#D59A5A" opacity="0.22" />
        </svg>
        <div className="absolute inset-0 bg-[#1D120C]/20" />
      </div>
    );
  }

  if (backdrop === "outdoor") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            "linear-gradient(180deg, #87C7F2 0%, #CBE7E2 46%, #8EB387 78%, #4F7652 100%)",
        }}
      >
        <svg
          viewBox="0 0 800 450"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full scale-110"
          style={{ filter: "blur(18px)" }}
        >
          {/* Sunlight glow */}
          <circle cx="630" cy="82" r="120" fill="#FFF7D6" opacity="0.82" />
          <circle cx="170" cy="95" r="95" fill="#FFFFFF" opacity="0.45" />
          <circle cx="380" cy="130" r="65" fill="#E6F4FF" opacity="0.5" />
          {/* Soft distant hills */}
          <path d="M-20 300 Q180 220 390 285 T820 265 V470 H-20 Z" fill="#6F9A71" opacity="0.72" />
          <path d="M-20 345 Q230 285 490 340 T820 315 V470 H-20 Z" fill="#4C774E" opacity="0.86" />
          {/* Foreground foliage bokeh */}
          <circle cx="85" cy="175" r="95" fill="#5D8C57" opacity="0.5" />
          <circle cx="725" cy="215" r="105" fill="#4E7E4C" opacity="0.46" />
          <circle cx="245" cy="240" r="42" fill="#FFF7D6" opacity="0.34" />
          <circle cx="520" cy="220" r="34" fill="#FFF7D6" opacity="0.38" />
        </svg>
        <div className="absolute inset-0 bg-md-surface-container/10" />
      </div>
    );
  }

  if (backdrop === "library") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            "linear-gradient(180deg, #1E1410 0%, #342118 52%, #1C120E 100%)",
        }}
      >
        <svg
          viewBox="0 0 800 450"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full scale-110"
          style={{ filter: "blur(16px)" }}
        >
          {/* Warm banker lamp pools */}
          <circle cx="400" cy="115" r="175" fill="#E8B86A" opacity="0.28" />
          <circle cx="165" cy="160" r="110" fill="#DFA856" opacity="0.24" />
          <circle cx="640" cy="165" r="110" fill="#DFA856" opacity="0.24" />
          {/* Left & right bookshelf silhouettes */}
          <rect x="20" y="20" width="210" height="390" fill="#2A1912" opacity="0.72" />
          <rect x="570" y="20" width="210" height="390" fill="#2A1912" opacity="0.72" />
          {/* Shelf bars */}
          {[95, 165, 235, 305].map((y) => (
            <g key={y}>
              <rect x="18" y={y} width="214" height="10" fill="#6B442A" opacity="0.58" />
              <rect x="568" y={y} width="214" height="10" fill="#6B442A" opacity="0.58" />
            </g>
          ))}
          {/* Subtle muted book spine color blocks */}
          <rect x="35" y="45" width="22" height="50" fill="#7D2D32" opacity="0.5" />
          <rect x="64" y="52" width="18" height="43" fill="#2B4B6B" opacity="0.52" />
          <rect x="90" y="42" width="24" height="53" fill="#3E5C45" opacity="0.48" />
          <rect x="122" y="48" width="20" height="47" fill="#A67E3F" opacity="0.48" />
          <rect x="590" y="114" width="22" height="51" fill="#2B4B6B" opacity="0.5" />
          <rect x="620" y="120" width="20" height="45" fill="#7D2D32" opacity="0.5" />
          <rect x="648" y="110" width="24" height="55" fill="#A67E3F" opacity="0.48" />
          <rect x="680" y="118" width="20" height="47" fill="#3E5C45" opacity="0.48" />
          {/* Reading table surface */}
          <rect x="-20" y="345" width="840" height="130" fill="#2B1A12" opacity="0.92" />
          <rect x="-20" y="340" width="840" height="12" fill="#8D613B" opacity="0.48" />
        </svg>
        <div className="absolute inset-0 bg-[#140D0A]/22" />
      </div>
    );
  }

  // Neutral studio backdrops
  const isDark = siteTheme === "dark";
  const isSepia = siteTheme === "sepia";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 transition-colors duration-200"
      style={{
        backgroundColor: isDark ? "#12151B" : isSepia ? "#EFE7D8" : "#EEF2F7",
        backgroundImage: isDark
          ? "radial-gradient(circle at 50% 42%, rgba(99,149,255,0.14), transparent 62%)"
          : isSepia
            ? "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.75), transparent 64%)"
            : "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.95), transparent 66%)",
      }}
    />
  );
}

function CheckCorner() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-md-primary text-md-on-primary shadow-sm"
    >
      <svg
        viewBox="0 0 16 16"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
      </svg>
    </span>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportPngFromSvg(
  config: ProjectIconConfig,
  size: 512 | 1024,
  title: string,
) {
  const svgString = renderProjectIconSvgString(config, size, title, `dxpng${size}`);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not decode SVG for PNG export."));
      image.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!pngBlob) throw new Error("Could not encode PNG blob.");
    downloadBlob(pngBlob, `drashx-project-icon-${size}.png`);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function HorizontalCarousel({
  ariaLabel,
  children,
}: {
  ariaLabel: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className="group relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-white to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-white to-transparent"
      />
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} left`}
        onClick={() => scrollByAmount(-260)}
        className="absolute left-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-md-surface-container text-fg-secondary shadow-sm backdrop-blur transition hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring "
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div
        ref={trackRef}
        role="listbox"
        aria-label={ariaLabel}
        className="flex flex-nowrap gap-3 overflow-x-auto scroll-smooth px-1 pb-2 pt-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} right`}
        onClick={() => scrollByAmount(260)}
        className="absolute right-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-md-surface-container text-fg-secondary shadow-sm backdrop-blur transition hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring "
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}

export const ProjectIconBuilder: React.FC<ProjectIconBuilderProps> = ({
  initialConfig = DEFAULT_PROJECT_ICON_CONFIG,
  projectTitle = "Commentary on Genesis",
  projectSubtitle = "Text-critical notes, lexical studies, and parallel Hebrew translation for the opening chapters of Torah.",
  projectMeta = "50 chapters · Public Edition · DrashX Press",
  onSave,
  onChange,
  siteTheme = "light",
  stickyTopOffset = "0px",
  saving: externalSaving = false,
  className = "",
}) => {
  const [config, setConfig] = useState<ProjectIconConfig>(initialConfig);
  const [past, setPast] = useState<ProjectIconConfig[]>([]);
  const [future, setFuture] = useState<ProjectIconConfig[]>([]);
  const [activeTab, setActiveTab] = useState<BuilderTab>("presets");
  const [backdrop, setBackdrop] = useState<PreviewBackdropId>("neutral");
  const [internalSaving, setInternalSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  const [jsonSheetOpen, setJsonSheetOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const overflowTrigger=useRef<HTMLButtonElement>(null);
  const nestedSheet=useRef<HTMLDivElement>(null);
  React.useEffect(()=>{
    if(!previewSheetOpen&&!jsonSheetOpen)return;
    const root=nestedSheet.current;if(!root)return;
    const trigger = overflowTrigger.current;
    const buttons=()=>Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]),textarea,input:not([type="hidden"]),[tabindex="0"]')).filter(el=>el.getClientRects().length>0);
    buttons()[0]?.focus();
    function keys(event:KeyboardEvent){
      if(event.key==="Escape"){event.preventDefault();event.stopPropagation();setPreviewSheetOpen(false);setJsonSheetOpen(false);return;}
      if(event.key!=="Tab")return;
      const items=buttons(),first=items[0],last=items[items.length-1];
      if((event.shiftKey&&document.activeElement===first)||(!event.shiftKey&&document.activeElement===last)||!root?.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first)?.focus();}
    }
    root.addEventListener("keydown",keys);
    return()=>{root.removeEventListener("keydown",keys);trigger?.focus();};
  },[previewSheetOpen,jsonSheetOpen]);


  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") {e.preventDefault();setMenuOpen(false);overflowTrigger.current?.focus();} };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [menuOpen]);

  const isSaving = externalSaving || internalSaving;
  const siteTokens = SURFACE_STYLES[siteTheme];
  const activeBackdropMeta = useMemo(
    () => BACKDROP_OPTIONS.find((b) => b.id === backdrop) ?? BACKDROP_OPTIONS[0],
    [backdrop],
  );
  const activeSurface = SURFACE_STYLES[siteTheme];
  const chromeDark = backdrop === "neutral" ? siteTheme === "dark" : activeBackdropMeta.isDarkChrome;
  const chromeBtnStyle: React.CSSProperties = {
    backgroundColor: chromeDark ? "rgba(20, 24, 32, 0.62)" : "rgba(255, 255, 255, 0.84)",
    borderColor: chromeDark ? "rgba(255, 255, 255, 0.2)" : "rgba(224, 227, 235, 0.95)",
    color: chromeDark ? "#F8FAFC" : "#1F2937",
  };
  const activePalette = useMemo(() => getPaletteById(config.palette), [config.palette]);

  const commit = useCallback(
    (next: ProjectIconConfig, pushHistory = true) => {
      if (pushHistory) {
        setPast((prev) => [...prev.slice(-29), config]);
        setFuture([]);
      }
      setConfig(next);
      onChange?.(next);
      setStatusMessage(null);
    },
    [config, onChange],
  );

  const update = useCallback(
    (patch: Partial<ProjectIconConfig>) => {
      commit({ ...config, ...patch });
    },
    [commit, config],
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [config, ...prev.slice(0, 29)]);
    setConfig(previous);
    onChange?.(previous);
  }, [config, onChange, past]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev.slice(-29), config]);
    setConfig(next);
    onChange?.(next);
  }, [config, future, onChange]);

  const handleReset = useCallback(() => {
    commit({
      ...DEFAULT_PROJECT_ICON_CONFIG,

    });
    setMenuOpen(false);
    setStatusMessage({ tone: "ok", text: "Reset to Classic Commentary." });
  }, [commit]);

  const handleRandomize = useCallback(() => {
    commit(createRandomProjectIconConfig());
  }, [commit]);

  const handleDownloadSvg = useCallback(() => {
    const svg = renderProjectIconSvgString(config, 512, projectTitle, "dxsvg");
    downloadBlob(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      "drashx-project-icon.svg",
    );
    setMenuOpen(false);
    setStatusMessage({ tone: "ok", text: "Downloaded vector SVG." });
  }, [config, projectTitle]);

  const handleDownloadPng = useCallback(
    async (size: 512 | 1024) => {
      setMenuOpen(false);
      try {
        await exportPngFromSvg(config, size, projectTitle);
        setStatusMessage({ tone: "ok", text: `Downloaded ${size}×${size} PNG.` });
      } catch (err) {
        setStatusMessage({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not export PNG.",
        });
      }
    },
    [config, projectTitle],
  );

  const handleExportJson = useCallback(() => {
    const pretty = JSON.stringify(config, null, 2);
    setJsonText(pretty);
    setMenuOpen(false);
    downloadBlob(
      new Blob([pretty], { type: "application/json;charset=utf-8" }),
      "drashx-project-icon.json",
    );
    setStatusMessage({ tone: "ok", text: "Exported configuration JSON." });
  }, [config]);

  const handleApplyJson = useCallback(() => {
    try {
      if(jsonText.length>4096)throw new Error("Icon JSON exceeds 4 KB.");
      const parsed = JSON.parse(jsonText) as unknown;
      const validated = parseProjectIconConfig(parsed);
      if (!validated) {
        setStatusMessage({ tone: "error", text: "Invalid icon config JSON schema." });
        return;
      }
      commit(validated);
      setJsonSheetOpen(false);
      setStatusMessage({ tone: "ok", text: "Imported icon JSON." });
    } catch {
      setStatusMessage({ tone: "error", text: "Could not parse JSON." });
    }
  }, [commit, jsonText]);

  const handleFileImport = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if(file.size>4096){setStatusMessage({tone:"error",text:"Icon JSON exceeds 4 KB."});return;}
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result ?? "")) as unknown;
          const validated = parseProjectIconConfig(parsed);
          if (!validated) {
            setStatusMessage({
              tone: "error",
              text: "Selected JSON does not match DrashX schema.",
            });
            return;
          }
          commit(validated);
          setJsonSheetOpen(false);
          setStatusMessage({ tone: "ok", text: `Imported ${file.name}.` });
        } catch {
          setStatusMessage({ tone: "error", text: `Could not read ${file.name}.` });
        }
      };
      reader.readAsText(file);
      event.target.value = "";
    },
    [commit],
  );

  const handleSave = useCallback(async () => {
    if (!onSave || isSaving) return;
    setInternalSaving(true);
    setStatusMessage(null);
    try {
      await onSave(config);
      setStatusMessage({ tone: "ok", text: "Project icon saved." });
    } catch (err) {
      setStatusMessage({
        tone: "error",
        text: err instanceof Error ? err.message : "Couldn’t save project icon.",
      });
    } finally {
      setInternalSaving(false);
    }
  }, [config, isSaving, onSave]);

  return (
    <div className={`mx-auto w-full max-w-4xl transition-colors duration-200 ${className}`} style={{ color: "var(--text-primary)" }}>
      {/* 1. Sticky 4:3 Preview Window */}
      <div className="sticky z-30 pb-3 pt-1 backdrop-blur-md" style={{ top: stickyTopOffset, backgroundColor: "var(--md-sys-color-surface-container)" }}>
        <div
          className="relative mx-auto flex aspect-[4/3] w-full max-w-[min(100%,52dvh)] items-center justify-center rounded-3xl border shadow-sm"
          style={{
            borderColor: chromeDark ? "rgba(255,255,255,0.14)" : activeSurface.border,
          }}
        >
          {/* Strictly clip backdrop layer to rounded frame so ⋯ menu never clips */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <BlurredSceneBackdrop backdrop={backdrop} siteTheme={siteTheme} />
          </div>

          {/* Top-left compact icon-only controls */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-1.5 sm:left-4 sm:top-4">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              aria-label="Undo"
              title="Undo"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-40"
              style={chromeBtnStyle}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 14L4 9l5-5" />
                <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              title="Redo"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-40"
              style={chromeBtnStyle}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 14l5-5-5-5" />
                <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
              </svg>
            </button>
            <button
              type="button"
              onClick={handleRandomize}
              aria-label="Randomize icon"
              title="Randomize"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-focus-ring"
              style={chromeBtnStyle}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 3h5v5" />
                <path d="M4 20L21 3" />
                <path d="M21 16v5h-5" />
                <path d="M15 15l6 6" />
                <path d="M4 4l5 5" />
              </svg>
            </button>
          </div>

          {/* Top-right uncluttered: Save pill + Overflow ⋯ */}
          <div ref={menuRef} className="absolute right-3 top-3 z-50 flex items-center gap-1.5 sm:right-4 sm:top-4">
            {onSave && (
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                aria-busy={isSaving || undefined}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-md-primary px-4 text-xs font-semibold text-md-on-primary shadow-sm transition hover:bg-md-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-wait disabled:opacity-55"
              >
                {isSaving ? "Saving…" : "Save"}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                ref={overflowTrigger}
                aria-label="More options"
                title="More options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-focus-ring"
                style={chromeBtnStyle}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-border-subtle bg-md-surface-container py-1 text-[13px] shadow-2xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setPreviewSheetOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Public Card &amp; Nav Preview
                  </button>
                  <div className="my-1 border-t border-border-subtle" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadSvg}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Download SVG
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleDownloadPng(512)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Download PNG (512px)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleDownloadPng(1024)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Download PNG (1024px)
                  </button>
                  <div className="my-1 border-t border-border-subtle" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportJson}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setJsonText(JSON.stringify(config, null, 2));
                      setJsonSheetOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-fg-primary hover:bg-canvas"
                  >
                    Import JSON
                  </button>
                  <div className="my-1 border-t border-border-subtle" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleReset}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-status-error hover:bg-md-surface-container"
                  >
                    Reset to Default
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Crisp centered Hero Icon inside the 4:3 stage */}
          <div className="relative z-10 flex h-full w-full items-center justify-center p-10 pb-14 sm:p-12 sm:pb-16">
            <ProjectIconSvg
              config={config}
              size={320}
              title={`${projectTitle} icon preview`}
              idPrefix="hero-stage"
              elevated
              className="h-full max-h-[82%] w-auto max-w-[82%] object-contain"
            />
          </div>

          {/* Bottom-docked Background Editor / Scene Selector (icon swatches only, no visible text labels) */}
          <div
            role="radiogroup"
            aria-label="Preview background"
            className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border p-1.5 backdrop-blur-md sm:bottom-4"
            style={{
              backgroundColor: chromeDark
                ? "rgba(20, 24, 32, 0.66)"
                : "rgba(255, 255, 255, 0.84)",
              borderColor: chromeDark
                ? "rgba(255, 255, 255, 0.2)"
                : "rgba(224, 227, 235, 0.95)",
            }}
          >
            {BACKDROP_OPTIONS.map((opt) => {
              const active = backdrop === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={opt.label}
                  title={opt.label}
                  onClick={() => setBackdrop(opt.id)}
                  className={`h-11 w-11 rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${
                    active
                      ? "scale-110 ring-2 ring-md-primary ring-offset-1"
                      : "opacity-80 hover:scale-105 hover:opacity-100"
                  }`}
                  style={{
                    background: opt.swatch,
                    borderColor:
                      opt.id === "library" || opt.id === "coffee-shop"
                        ? "rgba(255,255,255,0.35)"
                        : "rgba(15,23,42,0.18)",
                  }}
                />
              );
            })}
          </div>
        </div>

        <div
          className="mt-2.5 rounded-2xl border px-2 py-2 backdrop-blur-md"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
          role="tablist"
          aria-label="Icon builder categories"
          className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                tabIndex={active?0:-1}
                onKeyDown={event=>{const i=TABS.findIndex(t=>t.id===tab.id);const rtl=getComputedStyle(event.currentTarget).direction==="rtl";let j=i;if(event.key==="ArrowRight")j=(i+(rtl?-1:1)+TABS.length)%TABS.length;else if(event.key==="ArrowLeft")j=(i+(rtl?1:-1)+TABS.length)%TABS.length;else if(event.key==="Home")j=0;else if(event.key==="End")j=TABS.length-1;else return;event.preventDefault();setActiveTab(TABS[j].id);(event.currentTarget.parentElement?.children[j] as HTMLElement|undefined)?.focus();}}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${
                  active ? "bg-md-secondary-container text-md-on-secondary-container" : "text-fg-secondary hover:bg-md-surface-high"
                }`}

              >
                {tab.label}
              </button>
            );
          })}
        </div>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`mb-3 rounded-2xl border px-4 py-2 text-xs font-semibold ${
            statusMessage.tone === "error"
              ? "border-status-error bg-md-surface-container text-status-error"
              : "border-md-primary bg-md-secondary-container text-md-on-secondary-container"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* 2. Segmented Controls Directly Beneath 4:3 Stage */}
      <div className="rounded-3xl border p-3 shadow-sm transition-colors duration-200 sm:p-3.5" style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>


        {/* 3. 100% Graphic-Led Horizontal Side-to-Side Scrollable Carousels */}
        <div className="min-h-[112px]">
          {activeTab === "presets" && (
            <HorizontalCarousel ariaLabel="Quick presets">
              {PROJECT_ICON_PRESETS.map((preset) => {
                const isSelected =
                  config.frame === preset.config.frame &&
                  config.palette === preset.config.palette &&
                  config.emblem === preset.config.emblem &&
                  config.overlayMode === preset.config.overlayMode;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-label={`${preset.name}: ${preset.subtitle}`}
                    title={`${preset.name} — ${preset.subtitle}`}
                    onClick={() =>
                      commit({
                        schemaVersion: 1,
                        ...preset.config,

                      })
                    }
                    className={`relative flex h-24 w-24 flex-shrink-0 snap-start items-center justify-center rounded-2xl border p-2 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                      isSelected
                        ? "border-2 border-md-primary bg-md-secondary-container"
                        : "border-border-subtle bg-canvas hover:bg-md-secondary-container/45"
                    }`}
                  >
                    <ProjectIconSvg
                      config={{ schemaVersion: 1, ...preset.config }}
                      size={74}
                      idPrefix={`preset-${preset.id}`}
                    />
                    {isSelected && <CheckCorner />}
                  </button>
                );
              })}
            </HorizontalCarousel>
          )}

          {activeTab === "frame" && (
            <HorizontalCarousel ariaLabel="Icon frames">
              {PROJECT_ICON_FRAMES.map((frame) => {
                const isSelected = config.frame === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    aria-label={frame.name}
                    title={frame.name}
                    aria-pressed={isSelected}
                    onClick={() => update({ frame: frame.id })}
                    className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-2.5 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                      isSelected
                        ? "border-2 border-md-primary bg-md-secondary-container"
                        : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                    }`}
                  >
                    <svg viewBox="0 0 256 256" className="h-12 w-12" aria-hidden="true">
                      <path
                        d={getFramePath(frame.id, 4)}
                        fill={isSelected ? "rgba(26,115,232,0.16)" : "rgba(100,116,139,0.12)"}
                        stroke={isSelected ? "#1A73E8" : "#475569"}
                        strokeWidth="12"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                  </button>
                );
              })}
            </HorizontalCarousel>
          )}

          {activeTab === "color" && (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: siteTokens.textSecondary }}>
                  Foreground
                </div>
                <HorizontalCarousel ariaLabel="Foreground ink colors">
                  {PROJECT_ICON_INKS.map((ink) => {
                    const isSelected = (config.customForeground ?? "").toLowerCase() === ink.hex.toLowerCase();
                    return (
                      <button
                        key={ink.id}
                        type="button"
                        aria-label={ink.name}
                        title={ink.name}
                        aria-pressed={isSelected}
                        onClick={() => update({ customForeground: isSelected ? undefined : ink.hex })}
                        className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-1.5 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                          isSelected
                            ? "border-2 border-md-primary bg-md-secondary-container"
                            : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                        }`}
                      >
                        <span
                          className="h-full w-full rounded-xl border border-black/15 shadow-inner"
                          style={{ backgroundColor: ink.hex }}
                        />
                        {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                      </button>
                    );
                  })}
                </HorizontalCarousel>
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: siteTokens.textSecondary }}>
                  Background
                </div>
                <HorizontalCarousel ariaLabel="Background palettes and fills">
                  {PROJECT_ICON_PALETTES.map((pal) => {
                    const isSelected = config.palette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        aria-label={pal.name}
                        title={pal.name}
                        aria-pressed={isSelected}
                        onClick={() => update({ palette: pal.id })}
                        className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-1.5 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                          isSelected
                            ? "border-2 border-md-primary bg-md-secondary-container"
                            : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                        }`}
                      >
                        <span
                          className="h-full w-full rounded-xl border border-black/15 shadow-inner"
                          style={{ background: pal.swatchCss }}
                        />
                        {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                      </button>
                    );
                  })}
                </HorizontalCarousel>
              </div>
            </div>
          )}

          {activeTab === "texture" && (
            <HorizontalCarousel ariaLabel="Texture overlays">
              {PROJECT_ICON_TEXTURES.map((tex) => {
                const isSelected = config.texture === tex.id;
                const tid = `tex-iso-${tex.id}`;
                return (
                  <button
                    key={tex.id}
                    type="button"
                    aria-label={tex.name}
                    title={tex.name}
                    aria-pressed={isSelected}
                    onClick={() => update({ texture: tex.id })}
                    className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-1.5 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                      isSelected
                        ? "border-2 border-md-primary bg-md-secondary-container"
                        : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                    }`}
                  >
                    <svg viewBox="0 0 64 64" className="h-full w-full rounded-xl bg-md-primary" aria-hidden="true">
                      <defs>
                        {tex.id === "fine-grain" && (
                          <filter id={`${tid}-g`} x="0%" y="0%" width="100%" height="100%">
                            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" stitchTiles="stitch" />
                            <feColorMatrix type="saturate" values="0" />
                          </filter>
                        )}
                        {tex.id === "linen" && (
                          <pattern id={`${tid}-l`} width="10" height="10" patternUnits="userSpaceOnUse">
                            <path d="M0 0 H10 M0 5 H10" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.48" />
                            <path d="M0 0 V10 M5 0 V10" stroke="#FFFFFF" strokeWidth="1.0" opacity="0.34" />
                          </pattern>
                        )}
                        {tex.id === "subtle-grid" && (
                          <pattern id={`${tid}-sg`} width="16" height="16" patternUnits="userSpaceOnUse">
                            <path d="M16 0 L0 0 0 16" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.52" />
                            <circle cx="0" cy="0" r="1.6" fill="#FFFFFF" opacity="0.5" />
                          </pattern>
                        )}
                        {tex.id === "topo-wave" && (
                          <pattern id={`${tid}-tw`} width="48" height="22" patternUnits="userSpaceOnUse">
                            <path d="M0 11 Q12 1 24 11 T48 11" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.56" />
                            <path d="M0 20 Q12 10 24 20 T48 20" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.38" />
                          </pattern>
                        )}
                        {tex.id === "radial-glow" && (
                          <radialGradient id={`${tid}-rg`} cx="50%" cy="42%" r="60%">
                            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                            <stop offset="100%" stopColor="#1E3A63" stopOpacity="0" />
                          </radialGradient>
                        )}
                      </defs>
                      {tex.id === "none" && (
                        <line x1="16" y1="48" x2="48" y2="16" stroke="#93C5FD" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
                      )}
                      {tex.id === "fine-grain" && <rect width="64" height="64" filter={`url(#${tid}-g)`} opacity="0.62" />}
                      {tex.id === "linen" && <rect width="64" height="64" fill={`url(#${tid}-l)`} />}
                      {tex.id === "subtle-grid" && <rect width="64" height="64" fill={`url(#${tid}-sg)`} />}
                      {tex.id === "topo-wave" && <rect width="64" height="64" fill={`url(#${tid}-tw)`} />}
                      {tex.id === "radial-glow" && <rect width="64" height="64" fill={`url(#${tid}-rg)`} />}
                      {tex.id === "double-border" && (
                        <>
                          <rect x="8" y="8" width="48" height="48" rx="9" fill="none" stroke="#D9B978" strokeWidth="3" />
                          <rect x="15" y="15" width="34" height="34" rx="5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.8" />
                        </>
                      )}
                    </svg>
                    {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                  </button>
                );
              })}
            </HorizontalCarousel>
          )}

          {activeTab === "logo" && (
            <div className="space-y-3.5">
              {/* Segmented Logo Mode Switch: Text | Icon | Hybrid */}
              <div
                role="radiogroup"
                aria-label="Logo mode"
                className="inline-flex w-full rounded-full border p-1 sm:w-auto"
                style={{
                  backgroundColor: siteTheme === "dark" ? "#242B38" : siteTheme === "sepia" ? "#E7DCC8" : "#F1F4F9",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {(
                  [
                    { id: "monogram", label: "Text" },
                    { id: "emblem", label: "Icon" },
                    { id: "hybrid", label: "Hybrid" },
                  ] as const
                ).map((mode) => {
                  const activeMode = config.emblem === "monogram" ? "monogram" : config.overlayMode;
                  const active = activeMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        update({
                          overlayMode: mode.id,
                          ...(mode.id === "emblem" && config.emblem === "monogram" ? { emblem: "scripture-book" } : {}),
                        })
                      }
                      className={`flex-1 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:flex-none ${
                        active ? "shadow-sm" : "opacity-75 hover:opacity-100"
                      }`}
                      style={
                        active
                          ? { backgroundColor: "var(--bg-surface)", color: siteTheme === "dark" ? "#4D94FF" : "#1A73E8" }
                          : { color: siteTokens.textSecondary }
                      }
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {/* Text Controls (shown in Text & Hybrid modes) */}
              {(config.overlayMode === "monogram" || config.overlayMode === "hybrid" || config.emblem === "monogram") && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      aria-label="Monogram or short title text"
                      value={config.monogramText}
                      onChange={(e) => update({ monogramText: e.target.value })}
                      placeholder="GEN 1"
                      className="min-w-[120px] flex-1 rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm font-semibold text-fg-primary focus:border-md-primary focus:bg-md-surface-container focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_MONOGRAMS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => update({ monogramText: m })}
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                            config.monogramText === m
                              ? "border-md-primary bg-md-secondary-container text-md-primary"
                              : "border-border-subtle bg-md-surface-container text-fg-secondary hover:bg-canvas"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <HorizontalCarousel ariaLabel="Font pairings">
                    {PROJECT_ICON_FONTS.map((f) => {
                      const isSelected = config.font === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-label={f.name}
                          title={f.name}
                          aria-pressed={isSelected}
                          onClick={() => update({ font: f.id })}
                          className={`relative flex h-14 w-20 shrink-0 snap-start items-center justify-center rounded-2xl text-xl font-bold transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                            isSelected
                              ? "border-2 border-md-primary bg-md-secondary-container text-md-primary"
                              : "border border-border-subtle bg-canvas text-fg-primary hover:bg-md-secondary-container"
                          }`}
                          style={{ fontFamily: f.family }}
                        >
                          {f.sample}
                          {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                        </button>
                      );
                    })}
                  </HorizontalCarousel>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([400, 500, 600, 700, 800] as ProjectIconFontWeight[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => update({ fontWeight: w })}
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          config.fontWeight === w
                            ? "border-md-primary bg-md-secondary-container text-md-primary"
                            : "border-border-subtle bg-md-surface-container text-fg-secondary"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                    {(["tight", "normal", "wide", "editorial"] as ProjectIconTracking[]).map((tr) => (
                      <button
                        key={tr}
                        type="button"
                        onClick={() => update({ tracking: tr })}
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize transition ${
                          config.tracking === tr
                            ? "border-md-primary bg-md-secondary-container text-md-primary"
                            : "border-border-subtle bg-md-surface-container text-fg-secondary"
                        }`}
                      >
                        {tr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Icon / Emblem Carousel (shown in Icon & Hybrid modes) */}
              {(config.overlayMode === "emblem" || config.overlayMode === "hybrid") && config.emblem !== "monogram" && (
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: siteTokens.textSecondary }}>
                    Icon
                  </div>
                  <HorizontalCarousel ariaLabel="Centerpiece icons">
                    {PROJECT_ICON_EMBLEMS.filter((em) => em.id !== "monogram").map((em) => {
                      const isSelected = config.emblem === em.id;
                      const symFg = isSelected ? "#1A73E8" : "#334155";
                      const symFg2 = isSelected ? "#1A73E8" : "#64748B";
                      return (
                        <button
                          key={em.id}
                          type="button"
                          aria-label={em.name}
                          title={em.name}
                          aria-pressed={isSelected}
                          onClick={() => update({ emblem: em.id })}
                          className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-2 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                            isSelected
                              ? "border-2 border-md-primary bg-md-secondary-container"
                              : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                          }`}
                        >
                          {em.id === "none" ? (
                            <span className="h-9 w-9 rounded-full border-2 border-dashed border-slate-400" />
                          ) : (
                            <svg
                              viewBox="-56 -56 112 112"
                              className="h-11 w-11"
                              aria-hidden="true"
                              dangerouslySetInnerHTML={{ __html: renderEmblemMarkup(em.id, symFg, symFg2) }}
                            />
                          )}
                          {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                        </button>
                      );
                    })}
                  </HorizontalCarousel>
                </div>
              )}

              {/* Scale Slider */}
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: siteTokens.textSecondary }}>Scale</span>
                <input
                  type="range"
                  min={0.65}
                  max={1.35}
                  step={0.05}
                  aria-label="Logo scale"
                  value={config.emblemScale}
                  onChange={(e) => update({ emblemScale: Number(e.target.value) })}
                  className="flex-1 accent-md-primary"
                />
                <span className="w-10 text-right text-xs font-semibold tabular-nums" style={{ color: siteTokens.textSecondary }}>
                  {Math.round(config.emblemScale * 100)}%
                </span>
              </div>

              {/* Accent Row (always visible inside Logo tab) */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: siteTokens.textSecondary }}>
                  Accent
                </div>
                <HorizontalCarousel ariaLabel="Logo accents">
                  {PROJECT_ICON_ACCENTS.map((acc) => {
                    const isSelected = config.accent === acc.id;
                    const strokeC = isSelected ? "#1A73E8" : "#475569";
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        aria-label={acc.name}
                        title={acc.name}
                        aria-pressed={isSelected}
                        onClick={() => update({ accent: acc.id })}
                        className={`relative flex h-[74px] w-[74px] shrink-0 snap-start items-center justify-center rounded-2xl p-2 transition focus-visible:outline-2 focus-visible:outline-focus-ring ${
                          isSelected
                            ? "border-2 border-md-primary bg-md-secondary-container"
                            : "border border-border-subtle bg-canvas hover:bg-md-secondary-container"
                        }`}
                      >
                        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
                          {acc.id === "none" && (
                            <line x1="16" y1="48" x2="48" y2="16" stroke={strokeC} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
                          )}
                          {acc.id === "rim" && (
                            <rect x="8" y="8" width="48" height="48" rx="14" fill="none" stroke={strokeC} strokeWidth="5" />
                          )}
                          {acc.id === "pill" && (
                            <>
                              <rect x="10" y="10" width="44" height="44" rx="12" fill="none" stroke={strokeC} strokeWidth="2.5" opacity="0.35" />
                              <rect x="14" y="39" width="36" height="14" rx="7" fill={strokeC} />
                            </>
                          )}
                          {acc.id === "corner-spark" && (
                            <>
                              <rect x="10" y="10" width="44" height="44" rx="12" fill="none" stroke={strokeC} strokeWidth="2.5" opacity="0.35" />
                              <path d="M46 6 L49 15 L58 18 L49 21 L46 30 L43 21 L34 18 L43 15 Z" fill={strokeC} />
                            </>
                          )}
                          {acc.id === "inner-emboss" && (
                            <>
                              <rect x="8" y="8" width="48" height="48" rx="14" fill="rgba(100,116,139,0.1)" stroke={strokeC} strokeWidth="3.5" />
                              <rect x="14" y="14" width="36" height="36" rx="10" fill="none" stroke={strokeC} strokeWidth="2" opacity="0.65" />
                            </>
                          )}
                        </svg>
                        {isSelected && <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-md-primary text-[9px] font-bold text-md-on-primary shadow">✓</span>}
                      </button>
                    );
                  })}
                </HorizontalCarousel>
                {config.accent === "pill" && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      aria-label="Custom series badge text"
                      value={config.badgeText}
                      onChange={(e) => update({ badgeText: e.target.value, accent: "pill" })}
                      placeholder="VOL I"
                      className="w-28 rounded-xl border border-border-subtle bg-canvas px-3 py-1.5 text-xs font-bold uppercase text-fg-primary focus:border-md-primary focus:bg-md-surface-container focus:outline-none"
                    />
                    {QUICK_BADGES.map((bd) => (
                      <button
                        key={bd}
                        type="button"
                        onClick={() => update({ badgeText: bd, accent: "pill" })}
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          config.badgeText === bd
                            ? "border-md-primary bg-md-secondary-container text-md-primary"
                            : "border-border-subtle bg-md-surface-container text-fg-secondary"
                        }`}
                      >
                        {bd}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>



      {/* Public Card / Nav Size / OG Preview Sheet (opened from ⋯) */}
      {previewSheetOpen && (
        <div
          ref={nestedSheet}
          role="dialog"
          aria-modal="true"
          aria-label="Public card and nav size preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/45 p-4 backdrop-blur-sm"
          onClick={() => setPreviewSheetOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6"
            style={{
              backgroundColor: activeSurface.cardBg,
              borderColor: activeSurface.border,
              color: activeSurface.textPrimary,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {activePalette.name} · Scale &amp; Context Preview
              </h3>
              <button
                type="button"
                onClick={() => setPreviewSheetOpen(false)}
                aria-label="Close preview sheet"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-md-surface-container text-fg-secondary"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {[24, 32, 48].map((sz) => (
                  <div
                    key={sz}
                    className="flex flex-col items-center gap-1 rounded-xl border px-3 py-2"
                    style={{ borderColor: activeSurface.border }}
                  >
                    <ProjectIconSvg
                      config={config}
                      size={sz}
                      idPrefix={`sheet-tiny-${sz}`}
                    />
                    <span
                      className="text-[11px] font-semibold tabular-nums"
                      style={{ color: activeSurface.textSecondary }}
                    >
                      {sz}px
                    </span>
                  </div>
                ))}
              </div>

              <div
                className="flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center"
                style={{ borderColor: activeSurface.border }}
              >
                <ProjectIconSvg
                  config={config}
                  size={92}
                  idPrefix="sheet-detail"
                  elevated
                />
                <div className="min-w-0 flex-1">
                  <span
                    className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-md-primary"
                    style={{ backgroundColor: activeSurface.pillBg }}
                  >
                    Public project
                  </span>
                  <h4 className="mt-1.5 text-lg font-semibold">{projectTitle}</h4>
                  <p
                    className="mt-1 text-xs leading-relaxed"
                    style={{ color: activeSurface.textSecondary }}
                  >
                    {projectSubtitle}
                  </p>
                  <p
                    className="mt-1.5 text-[11px] font-medium tabular-nums"
                    style={{ color: activeSurface.textSecondary }}
                  >
                    {projectMeta}
                  </p>
                </div>
              </div>

              <div
                className="flex aspect-[1200/630] w-full items-center justify-between gap-4 overflow-hidden rounded-2xl border p-5"
                style={{
                  borderColor: activeSurface.border,
                  background:
                    siteTheme === "dark"
                      ? "linear-gradient(135deg, #161B24 0%, #1F2A3A 100%)"
                      : siteTheme === "sepia"
                        ? "linear-gradient(135deg, #FBF7F0 0%, #EFE5D3 100%)"
                        : "linear-gradient(135deg, #FFFFFF 0%, #EDF3FD 100%)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-md-primary">
                    DRASHX.COM
                  </p>
                  <p className="mt-1 truncate text-lg font-semibold">
                    {projectTitle}
                  </p>
                  <p
                    className="mt-1 text-xs"
                    style={{ color: activeSurface.textSecondary }}
                  >
                    {projectMeta}
                  </p>
                </div>
                <ProjectIconSvg
                  config={config}
                  size={88}
                  idPrefix="sheet-og"
                  elevated
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* JSON Import Sheet (opened from ⋯) */}
      {jsonSheetOpen && (
        <div
          ref={nestedSheet}
          role="dialog"
          aria-modal="true"
          aria-label="Import icon configuration JSON"
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/45 p-4 backdrop-blur-sm"
          onClick={() => setJsonSheetOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border-subtle bg-md-surface-container p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-3 text-base font-semibold text-fg-primary">
              Import JSON Config
            </h3>
            {statusMessage?.tone==="error"&&<p role="alert" className="my-2 text-sm text-status-error">{statusMessage.text}</p>}
            <textarea
              maxLength={4096}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={8}
              aria-label="Project icon JSON configuration"
              className="w-full rounded-xl border border-border-subtle bg-canvas p-3 font-mono text-xs text-fg-primary focus:border-md-primary focus:bg-md-surface-container focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full border border-border-subtle bg-md-surface-container px-3.5 py-2 text-xs font-semibold text-fg-secondary"
              >
                Load File…
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setJsonSheetOpen(false)}
                  className="rounded-full border border-border-subtle bg-md-surface-container px-3.5 py-2 text-xs font-semibold text-fg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyJson}
                  className="rounded-full bg-md-primary px-4 py-2 text-xs font-semibold text-md-on-primary"
                >
                  Apply JSON
                </button>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileImport}
            />
          </div>
        </div>
      )}
    </div>
  );
};
