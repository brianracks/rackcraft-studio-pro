import { Check, LoaderCircle, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { digitizeFromTexts, digitizeRackSpec } from "@/lib/rack/digitize";
import { recognizePlanText } from "@/lib/rack/import/ocr";
import type { ExtractedMeasurement } from "@/lib/rack/import/measure";
import type { SrcText } from "@/lib/rack/import/types";
import { useRackStore } from "@/lib/rack/store";
import type { DigitizedSpecs } from "@/lib/rack/types";

interface Rasterized {
  imageDataUrl: string;
  /** Embedded PDF text items in page points (empty for images/scans). */
  pdfTexts: SrcText[];
  /** Raster pixels per PDF point, to map OCR words into page points. */
  rasterScale: number;
}

async function rasterizeFile(file: File): Promise<Rasterized> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const data = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data }).promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    // Embedded text first: exact dimension strings with positions, no OCR.
    // (Many CAD sheets have a partial text layer — outlined labels still
    // need OCR, so both are combined in handleFile.)
    const pdfTexts: SrcText[] = [];
    try {
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [x, y] = base.convertToViewportPoint(item.transform[4], item.transform[5]);
        pdfTexts.push({ x, y, text: item.str.trim(), layer: "PDF text" });
      }
    } catch {
      // No usable text layer; OCR fallback handles it.
    }
    // Keep enough resolution for small dimension labels to survive OCR.
    const scale = Math.min(3000 / base.width, 3000 / base.height, 4);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not draw PDF page.");
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return { imageDataUrl: canvas.toDataURL("image/png"), pdfTexts, rasterScale: scale };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(3000 / bitmap.width, 3000 / bitmap.height, 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read image.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { imageDataUrl: canvas.toDataURL("image/png"), pdfTexts: [], rasterScale: 1 };
}

function SpecRows({ specs }: { specs: DigitizedSpecs }) {
  const rows: Array<[string, string]> = [];
  if (specs.manufacturer) rows.push(["Manufacturer", specs.manufacturer]);
  if (specs.uprightHeight)
    rows.push(["Upright", `${specs.uprightHeight}" H × ${specs.uprightDepth ?? "—"}" D`]);
  if (specs.beamLength) rows.push(["Beam length", `${specs.beamLength}"`]);
  if (specs.baysPerRow)
    rows.push([
      "Layout",
      `${specs.baysPerRow} bays · ${specs.numRows ?? "—"} rows · ${specs.isDoubleRow ? "double" : "single"}`,
    ]);
  if (specs.beamLevels?.length)
    rows.push([
      "Levels",
      specs.beamLevels.map((l) => `${l.height}" ${l.faceHeight ?? ""} ${l.pinType ?? ""}`).join(" / "),
    ]);
  if (specs.deckingType) rows.push(["Decking", specs.deckingType]);
  if (specs.notes) rows.push(["Notes", specs.notes]);
  if (rows.length === 0) rows.push(["Result", "No numeric specs found — try a clearer scan."]);
  return (
    <ul className="space-y-1.5 font-mono text-xs">
      {rows.map(([k, v]) => (
        <li key={k}>
          <span className="text-muted">{k}: </span>
          <span className="text-foreground">{v}</span>
        </li>
      ))}
    </ul>
  );
}

export function DigitizerView() {
  const apply = useRackStore((s) => s.applyDigitizedSpecs);
  const setTab = useRackStore((s) => s.setTab);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [specs, setSpecs] = useState<DigitizedSpecs | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<ExtractedMeasurement[]>([]);
  const [source, setSource] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setSpecs(null);
    setSummary(null);
    setMeasurements([]);
    setSource(null);
    try {
      const { imageDataUrl, pdfTexts, rasterScale } = await rasterizeFile(file);
      setPreview(imageDataUrl);
      let result;
      if (pdfTexts.length > 0) {
        // Partial text layers are common: embedded dims + OCR for outlined
        // labels (elevation type, manufacturer). Merge in page points.
        const recognized = await recognizePlanText(imageDataUrl);
        const ocrTexts = recognized.texts.map((text) => ({
          ...text,
          x: text.x / rasterScale,
          y: text.y / rasterScale,
        }));
        result = digitizeFromTexts(
          [...pdfTexts, ...ocrTexts],
          ocrTexts.length > 0 ? "PDF text + OCR" : "PDF text",
        );
      } else {
        result = await digitizeRackSpec({ data: { imageDataUrl } });
      }
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setSpecs(result.specs);
      setSummary(result.summary);
      setMeasurements(result.measurements);
      setSource(result.source);
      toast.success("Specs digitized");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not read that file.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 custom-scroll">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="text-center">
          <h2 className="text-xl font-semibold tracking-tight">Rack spec digitizer</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
            Upload a PDF, photo, or spec sheet. Frame height, beam elevations, and bay
            counts are read on this device (nothing is uploaded), then loaded into the
            active group after you review them.
          </p>
        </div>

        <label className="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center transition-colors duration-150 hover:border-accent">
          <input
            type="file"
            accept="image/*,.pdf,application/pdf"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Upload className="mb-3 size-8 text-muted" />
          <p className="text-sm font-semibold">Drop a scan or click to browse</p>
          <p className="mt-1 text-xs text-muted">PNG, JPG, or first page of a PDF</p>
        </label>

        {preview ? (
          <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Analyzed scan
              </span>
              <span className="rounded-sm border border-border px-2 py-0.5 font-mono text-[10px] text-muted">
                {busy ? "Reading…" : error ? "Needs review" : "Ready"}
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex max-h-64 items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
                <img src={preview} alt="Uploaded rack scan" className="max-h-60 object-contain" />
              </div>
              <div className="space-y-3">
                {busy ? (
                  <p className="inline-flex items-center gap-2 text-sm text-muted">
                    <LoaderCircle className="size-4 animate-spin" /> Reading elevations and beam
                    marks…
                  </p>
                ) : error ? (
                  <p className="text-sm text-danger">{error}</p>
                ) : specs ? (
                  <>
                    {summary ? <p className="text-sm text-accent">{summary}</p> : null}
                    {source ? (
                      <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        Source: {source} · review before applying
                      </p>
                    ) : null}
                    <SpecRows specs={specs} />
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["Frame H (in)", "uprightHeight"],
                          ["Beam L (in)", "beamLength"],
                          ["Depth (in)", "uprightDepth"],
                        ] as const
                      ).map(([label, key]) => (
                        <label key={key} className="text-[11px] text-muted">
                          {label}
                          <input
                            type="number"
                            inputMode="numeric"
                            className="mt-1 h-11 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
                            value={specs[key] ?? ""}
                            onChange={(e) =>
                              setSpecs({
                                ...specs,
                                [key]: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <label className="block text-[11px] text-muted">
                      Beam elevations (in, comma separated)
                      <input
                        type="text"
                        inputMode="numeric"
                        className="mt-1 h-11 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
                        value={(specs.beamLevels ?? []).map((l) => l.height).join(", ")}
                        onChange={(e) =>
                          setSpecs({
                            ...specs,
                            beamLevels: e.target.value
                              .split(",")
                              .map((v) => Number(v.trim()))
                              .filter((v) => v > 0)
                              .map((height) => ({ height })),
                          })
                        }
                      />
                    </label>
                    {measurements.length > 0 ? (
                      <p className="font-mono text-[11px] leading-relaxed text-muted">
                        Dimensions read:{" "}
                        {measurements
                          .slice(0, 14)
                          .map((m) => m.raw + (m.label ? ` ${m.label}` : ""))
                          .join(" · ")}
                      </p>
                    ) : null}
                    <Button
                      className="w-full"
                      onClick={() => {
                        apply(specs);
                        setTab("elevation");
                        toast.success("Applied to the active group");
                      }}
                    >
                      <Check className="size-4" /> Apply to active group
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
