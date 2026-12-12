import { ChevronLeft, ChevronRight, Minus, Plus, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { drawRowElevation, type BayHit, type BeamHit } from "@/lib/rack/elevation";
import { resolveBay } from "@/lib/rack/bay-config";
import { calculateCapacity, getRowMultiplicity } from "@/lib/rack/geometry";
import { useActiveGroup, useRackStore } from "@/lib/rack/store";
import { BEAM_LENGTHS, FACE_HEIGHTS } from "@/lib/rack/types";
import { backingStoreRatio, cn } from "@/lib/utils";

export function ElevationView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hitsRef = useRef<BeamHit[]>([]);
  const bayHitsRef = useRef<BayHit[]>([]);
  const dragRef = useRef<
    | { kind: "beam"; bay: number; idx: number; startY: number; startHeight: number }
    | { kind: "pan"; startX: number; startScroll: number }
    | null
  >(null);
  const scaleRef = useRef(1);
  const [zoom, setZoom] = useState(1);
  const [applyToRow, setApplyToRow] = useState(false);
  const group = useActiveGroup();
  const groups = useRackStore((s) => s.groups);
  const showDimensions = useRackStore((s) => s.showDimensions);
  const showLabels = useRackStore((s) => s.showLabels);
  const selectedBeamLevelIdx = useRackStore((s) => s.selectedBeamLevelIdx);
  const rowIndex = Math.min(useRackStore((s) => s.elevationRowIndex), Math.max(0, group.numRows - 1));
  const selectedBay = Math.min(useRackStore((s) => s.selectedBayIndex), Math.max(0, group.baysPerRow - 1));
  const setShowDimensions = useRackStore((s) => s.setShowDimensions);
  const setShowLabels = useRackStore((s) => s.setShowLabels);
  const setSelectedBeamLevelIdx = useRackStore((s) => s.setSelectedBeamLevelIdx);
  const setElevationRowIndex = useRackStore((s) => s.setElevationRowIndex);
  const setSelectedBayIndex = useRackStore((s) => s.setSelectedBayIndex);
  const patchBay = useRackStore((s) => s.patchBay);
  const addBayBeamLevel = useRackStore((s) => s.addBayBeamLevel);
  const removeBayBeamLevel = useRackStore((s) => s.removeBayBeamLevel);
  const nudgeBayBeamLevel = useRackStore((s) => s.nudgeBayBeamLevel);
  const capacity = calculateCapacity(groups, group.id);
  const bay = resolveBay(group, rowIndex, selectedBay);
  const faces = getRowMultiplicity(group);
  const scope = applyToRow ? "row" : "bay";

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const render = () => {
      const dpr = backingStoreRatio();
      const width = wrap.clientWidth;
      const height = wrap.clientHeight;
      if (width < 8 || height < 8) return;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const state = useRackStore.getState();
      const active = state.groups.find((g) => g.id === state.activeGroupId) ?? state.groups[0];
      const drawn = drawRowElevation(ctx, {
        width,
        height,
        group: active,
        rowIndex: Math.min(state.elevationRowIndex, Math.max(0, active.numRows - 1)),
        showDimensions: state.showDimensions,
        showLabels: state.showLabels,
        selectedBay: Math.min(state.selectedBayIndex, Math.max(0, active.baysPerRow - 1)),
        selectedBeamIdx: state.selectedBeamLevelIdx,
      });
      hitsRef.current = drawn.hits;
      bayHitsRef.current = drawn.bayHits;
      scaleRef.current = drawn.scale;
    };

    render();
    const unsub = useRackStore.subscribe(render);
    const ro = new ResizeObserver(render);
    ro.observe(wrap);
    return () => {
      unsub();
      ro.disconnect();
    };
  }, [zoom]);

  function pointerPos(e: ReactPointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const pos = pointerPos(e);
    const hit = [...hitsRef.current]
      .reverse()
      .find((h) => pos.x >= h.x && pos.x <= h.x + h.w && pos.y >= h.y && pos.y <= h.y + h.h);
    if (hit && hit.bay !== undefined) {
      setSelectedBayIndex(hit.bay);
      setSelectedBeamLevelIdx(hit.idx);
      const state = useRackStore.getState();
      const active = state.groups.find((g) => g.id === state.activeGroupId) ?? state.groups[0];
      const row = Math.min(state.elevationRowIndex, Math.max(0, active.numRows - 1));
      const height = resolveBay(active, row, hit.bay).beamLevels[hit.idx]?.height ?? 0;
      dragRef.current = { kind: "beam", bay: hit.bay, idx: hit.idx, startY: pos.y, startHeight: height };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const bayHit = bayHitsRef.current.find((h) => pos.x >= h.x && pos.x <= h.x + h.w);
    if (bayHit) {
      setSelectedBayIndex(bayHit.bay);
      setSelectedBeamLevelIdx(null);
    }
    dragRef.current = {
      kind: "pan",
      startX: e.clientX,
      startScroll: scrollRef.current?.scrollLeft ?? 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === "pan") {
      if (scrollRef.current) {
        scrollRef.current.scrollLeft = drag.startScroll - (e.clientX - drag.startX);
      }
      return;
    }
    const pos = pointerPos(e);
    // Snap drags to 2" increments, like RackCraft Mobile.
    const deltaInches = Math.round(((drag.startY - pos.y) / Math.max(0.05, scaleRef.current)) / 2) * 2;
    const state = useRackStore.getState();
    const active = state.groups.find((g) => g.id === state.activeGroupId) ?? state.groups[0];
    const row = Math.min(state.elevationRowIndex, Math.max(0, active.numRows - 1));
    const current = resolveBay(active, row, drag.bay).beamLevels[drag.idx]?.height;
    if (current === undefined) return;
    const step = drag.startHeight + deltaInches - current;
    if (step !== 0) nudgeBayBeamLevel(row, drag.bay, drag.idx, step);
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const state = useRackStore.getState();
      if (state.activeTab !== "elevation") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const idx = state.selectedBeamLevelIdx;
      if (idx === null) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const step = e.shiftKey ? 6 : 2;
        nudgeBayBeamLevel(
          state.elevationRowIndex,
          state.selectedBayIndex,
          idx,
          e.key === "ArrowUp" ? step : -step,
        );
      }
      if (e.key === "Escape") setSelectedBeamLevelIdx(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nudgeBayBeamLevel, setSelectedBeamLevelIdx]);

  const levelIdx = selectedBeamLevelIdx;
  const chip = (active: boolean) =>
    cn(
      "inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-md border px-2 text-xs font-semibold tabular-nums",
      active
        ? "border-accent bg-accent/15 text-accent"
        : "border-border bg-surface text-foreground hover:bg-surface-elevated",
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
      <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          Row elevation
          <span className="rounded-sm border border-accent/30 bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
            {group.id === group.name ? group.name : `${group.id} ${group.name}`}
          </span>
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous row"
              disabled={rowIndex <= 0}
              onClick={() => setElevationRowIndex(rowIndex - 1)}
              className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface disabled:opacity-40 sm:size-8"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="min-w-24 text-center text-xs font-semibold tabular-nums">
              Row {rowIndex + 1} of {group.numRows}
              {faces > 1 ? ` · ${faces === 2 ? "double" : `${faces}x`}` : " · single"}
            </span>
            <button
              type="button"
              aria-label="Next row"
              disabled={rowIndex >= group.numRows - 1}
              onClick={() => setElevationRowIndex(rowIndex + 1)}
              className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface disabled:opacity-40 sm:size-8"
            >
              <ChevronRight className="size-4" />
            </button>
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5">
            <input
              type="checkbox"
              checked={showDimensions}
              onChange={(e) => setShowDimensions(e.target.checked)}
              className="accent-accent"
            />
            Dimensions
          </label>
          <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="accent-accent"
            />
            Beam callouts
          </label>
          <button
            type="button"
            onClick={() => setZoom((z) => (z >= 2 ? 1 : 2))}
            className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 font-semibold hover:bg-surface-elevated"
          >
            {zoom >= 2 ? "Fit row" : "Zoom 2x"}
          </button>
          <button
            type="button"
            onClick={() => setSelectedBeamLevelIdx(null)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 hover:bg-surface-elevated"
          >
            <RefreshCw className="size-3" /> Clear
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden rounded-xl border border-border bg-paper"
      >
        <div ref={wrapRef} className="relative h-full" style={{ width: `${zoom * 100}%` }}>
          <canvas
            ref={canvasRef}
            className="h-full w-full touch-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
          <div className="pointer-events-none absolute top-3 right-3 hidden rounded-xl border border-border bg-background/90 px-3 py-2 text-xs shadow-lg sm:flex sm:items-center sm:gap-3">
            <span className="font-semibold tabular-nums text-accent">
              {capacity.activeGroup.toLocaleString()} positions ({group.id})
            </span>
            <span className="border-l border-border pl-3 text-muted">
              Warehouse{" "}
              <span className="font-semibold tabular-nums text-brand">
                {capacity.visibleTotal.toLocaleString()}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Slim bay control bar — never blocks the elevation. */}
      <div className="no-print mt-2 rounded-xl border border-border bg-surface p-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-xs font-bold whitespace-nowrap">
            Bay {selectedBay + 1}
            <span className="ml-1 font-medium text-muted">
              {bay.beamLength}" · {bay.beamLevels.length} levels
              {levelIdx !== null && bay.beamLevels[levelIdx]
                ? ` · L${levelIdx + 1} @ ${bay.beamLevels[levelIdx].height}"`
                : ""}
            </span>
          </span>
          <label className="inline-flex h-11 items-center gap-1.5 text-xs font-medium sm:h-8">
            <input
              type="checkbox"
              checked={applyToRow}
              onChange={(e) => setApplyToRow(e.target.checked)}
              className="accent-accent"
            />
            Apply to row
          </label>
          <span className="ml-auto flex items-center gap-1">
            <button
              type="button"
              aria-label="Beam level down 2 inches"
              disabled={levelIdx === null}
              onClick={() => levelIdx !== null && nudgeBayBeamLevel(rowIndex, selectedBay, levelIdx, -2)}
              className={cn(chip(false), "disabled:opacity-40")}
            >
              ↓2"
            </button>
            <button
              type="button"
              aria-label="Beam level up 2 inches"
              disabled={levelIdx === null}
              onClick={() => levelIdx !== null && nudgeBayBeamLevel(rowIndex, selectedBay, levelIdx, 2)}
              className={cn(chip(false), "disabled:opacity-40")}
            >
              ↑2"
            </button>
            <button
              type="button"
              onClick={() => addBayBeamLevel(rowIndex, selectedBay)}
              className={chip(false)}
            >
              <Plus className="size-3.5" /> Lvl
            </button>
            <button
              type="button"
              disabled={levelIdx === null || bay.beamLevels.length <= 1}
              onClick={() => levelIdx !== null && removeBayBeamLevel(rowIndex, selectedBay, levelIdx)}
              className={cn(chip(false), "disabled:opacity-40")}
            >
              <Minus className="size-3.5" /> Lvl
            </button>
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="shrink-0 text-[11px] font-semibold tracking-wide text-muted uppercase">
            Length
          </span>
          {BEAM_LENGTHS.map((len) => (
            <button
              key={len.value}
              type="button"
              onClick={() => patchBay(rowIndex, selectedBay, { beamLength: len.value }, scope)}
              className={chip(bay.beamLength === len.value)}
            >
              {len.value}"
            </button>
          ))}
          <span className="ml-2 shrink-0 text-[11px] font-semibold tracking-wide text-muted uppercase">
            Face
          </span>
          {FACE_HEIGHTS.map((face) => (
            <button
              key={face}
              type="button"
              onClick={() => patchBay(rowIndex, selectedBay, { faceHeight: face }, scope)}
              className={chip(bay.beamLevels.every((lvl) => lvl.faceHeight === face))}
            >
              {face}
            </button>
          ))}
        </div>
        <p className="mt-1 hidden text-[11px] text-muted sm:block">
          Tap a bay, tap a beam to select its level, drag it or use ↑/↓ (2" steps, Shift = 6").
          Length/face buttons edit {applyToRow ? "every bay in this row" : "the selected bay only"}.
        </p>
      </div>
    </div>
  );
}
