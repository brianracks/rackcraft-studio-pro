import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { ClipboardList, Minus, Plus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { toast } from "sonner";
import * as THREE from "three";
import { ElevationView } from "@/components/rack/ElevationView";
import { RackRow } from "@/components/rack/ThreeView";
import { NativeSelect } from "@/components/ui/input";
import { copyBayConfig, resolveBay, rowLengthIn, withUprightHeight } from "@/lib/rack/bay-config";
import { BEAM_COLOR_PRESETS, UPRIGHT_COLOR_PRESETS } from "@/lib/rack/colors";
import {
  clearFieldLogs,
  csvTable,
  fieldLogsCsv,
  readFieldLogs,
  writeFieldLog,
  type FieldLog,
} from "@/lib/rack/field-log";
import { computeBom } from "@/lib/rack/bom";
import { calculateCapacity } from "@/lib/rack/geometry";
import { rowBeamPicks } from "@/lib/rack/row-picks";
import { useActiveGroup, useRackStore } from "@/lib/rack/store";
import {
  BEAM_LENGTHS,
  DECKING_TYPES,
  FACE_HEIGHTS,
  FLUE_GAPS,
  FRAME_DEPTHS,
  ROW_TYPES,
  type ConfigGroup,
  type RowMultiplicity,
} from "@/lib/rack/types";
import { umhBeamRating } from "@/lib/rack/umh-ratings";
import { cn, formatInches } from "@/lib/utils";

type SheetTab = "dimensions" | "beams" | "frame" | "log";
type CanvasMode = "field" | "drawing";

function isPhoneWebgl(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(max-width: 900px)").matches;
}

function BlockBrowserGestures() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const block = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    const el = gl.domElement;
    el.style.touchAction = "none";
    el.addEventListener("touchmove", block, { passive: false });
    return () => el.removeEventListener("touchmove", block);
  }, [gl]);
  return null;
}

function fieldCamera(height: number, length: number) {
  const dist = Math.max(260, Math.max(length, height) * 1.8);
  const pitch = 0.35;
  const yaw = 0.55;
  const targetY = height / 2;
  return {
    position: [
      dist * Math.cos(pitch) * Math.sin(yaw),
      targetY + dist * Math.sin(pitch),
      dist * Math.cos(pitch) * Math.cos(yaw),
    ] as [number, number, number],
    target: [0, targetY, 0] as [number, number, number],
  };
}

function FrameRig({
  frameKey,
  height,
  length,
}: {
  frameKey: string;
  height: number;
  length: number;
}) {
  const { camera, controls, invalidate } = useThree();
  const metrics = useRef({ height, length });
  metrics.current = { height, length };
  useEffect(() => {
    const view = fieldCamera(metrics.current.height, metrics.current.length);
    camera.position.set(view.position[0], view.position[1], view.position[2]);
    camera.lookAt(view.target[0], view.target[1], view.target[2]);
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = 45;
    const dist = Math.hypot(
      view.position[0] - view.target[0],
      view.position[1] - view.target[1],
      view.position[2] - view.target[2],
    );
    perspective.far = Math.max(4000, dist * 8);
    perspective.updateProjectionMatrix();
    const ctrl = controls as unknown as { target?: THREE.Vector3; update?: () => void } | null;
    if (ctrl?.target) {
      ctrl.target.set(view.target[0], view.target[1], view.target[2]);
      ctrl.update?.();
    }
    invalidate();
  }, [camera, controls, frameKey, invalidate]);
  return null;
}

function chip(active: boolean) {
  return cn(
    "inline-flex h-11 shrink-0 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold sm:h-8",
    active ? "border-accent bg-accent/15 text-accent" : "border-border bg-surface text-foreground",
  );
}

function downloadText(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function browserStore() {
  return typeof localStorage === "undefined" ? null : localStorage;
}

/**
 * RackCraft Mobile's field configurator, bound to the studio design.
 * The 3D row is the canvas. Dimensions, beam TOB, frame specs, and the
 * field log sit in the sheet under it. The 2D elevation drawing stays
 * one toggle away.
 */
export function FieldView() {
  const [mode, setMode] = useState<CanvasMode>("field");
  const [sheet, setSheet] = useState<SheetTab>("beams");
  const [specsOpen, setSpecsOpen] = useState(false);
  const [spin, setSpin] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [logs, setLogs] = useState<FieldLog[]>([]);
  const [rowLabel, setRowLabel] = useState("Row 1");
  const [bayTag, setBayTag] = useState("A");
  const [notes, setNotes] = useState("");

  const group = useActiveGroup();
  const groups = useRackStore((s) => s.groups);
  const showPallets = useRackStore((s) => s.showPallets);
  const setShowPallets = useRackStore((s) => s.setShowPallets);
  const rowIndex = Math.min(useRackStore((s) => s.elevationRowIndex), Math.max(0, group.numRows - 1));
  const selectedBay = Math.min(useRackStore((s) => s.selectedBayIndex), Math.max(0, group.baysPerRow - 1));
  const selectedBeamLevelIdx = useRackStore((s) => s.selectedBeamLevelIdx);
  const setElevationRowIndex = useRackStore((s) => s.setElevationRowIndex);
  const setSelectedBayIndex = useRackStore((s) => s.setSelectedBayIndex);
  const setSelectedBeamLevelIdx = useRackStore((s) => s.setSelectedBeamLevelIdx);
  const patchActiveGroup = useRackStore((s) => s.patchActiveGroup);
  const patchBay = useRackStore((s) => s.patchBay);
  const addBayBeamLevel = useRackStore((s) => s.addBayBeamLevel);
  const removeBayBeamLevel = useRackStore((s) => s.removeBayBeamLevel);
  const nudgeBayBeamLevel = useRackStore((s) => s.nudgeBayBeamLevel);

  const bay = resolveBay(group, rowIndex, selectedBay);
  const levelIdx =
    selectedBeamLevelIdx !== null && bay.beamLevels[selectedBeamLevelIdx] ? selectedBeamLevelIdx : null;
  const picks = useMemo(() => rowBeamPicks(group, rowIndex), [group, rowIndex]);
  const rowLength = rowLengthIn(group, rowIndex);
  const positions = calculateCapacity(groups, group.id).activeGroup;
  const faceIn = Number.parseFloat(bay.beamLevels[0]?.faceHeight ?? "4") || 4;
  const rating = umhBeamRating(bay.beamLength, faceIn);

  useEffect(() => {
    const store = browserStore();
    if (store) setLogs(readFieldLogs(store));
  }, [sheet]);

  if (mode === "drawing") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="no-print flex shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1.5">
          <span className="text-xs font-semibold">2D elevation drawing</span>
          <button type="button" className={chip(false)} onClick={() => setMode("field")}>
            Field view
          </button>
        </div>
        <ElevationView />
      </div>
    );
  }

  function stepHeight(delta: number) {
    const next = Math.max(48, Math.min(480, group.uprightHeight + delta));
    patchActiveGroup(withUprightHeight(group, next));
  }

  function stepBays(delta: number) {
    patchActiveGroup({ baysPerRow: Math.max(1, Math.min(50, group.baysPerRow + delta)) });
  }

  function copyBay(targets: number[], label: string) {
    const bayOverrides = copyBayConfig(group, rowIndex, selectedBay, targets);
    if (!bayOverrides) return;
    patchActiveGroup({ bayOverrides });
    toast(label);
  }

  function saveLog() {
    const store = browserStore();
    if (!store) return;
    const result = writeFieldLog(store, {
      projectName: group.name,
      groupId: group.id,
      groupName: group.name,
      rowLabel,
      bayTag,
      notes,
      uprightHeight: group.uprightHeight,
      uprightDepth: group.uprightDepth,
      beamLength: bay.beamLength,
      baysPerRow: group.baysPerRow,
      levels: bay.beamLevels.map((lvl) => lvl.height),
    });
    setLogs(result.logs);
    toast(result.ok ? "Saved to the field log" : "Could not save the field log");
  }

  function bomCsv(): string {
    const bom = computeBom([{ ...group, visibleInFloorPlan: true }]);
    return csvTable([
      ["qty", "description", "partNo", "lineTotal"],
      ...bom.lines.map((line) => [line.qty, line.description, line.partNo, line.lineTotal.toFixed(2)]),
    ]);
  }

  function bomText(): string {
    const bom = computeBom([{ ...group, visibleInFloorPlan: true }]);
    return bom.lines
      .map((line) => `${line.qty}\t${line.description}\t${line.partNo}\t${line.lineTotal.toFixed(2)}`)
      .join("\n");
  }

  const sheetButton = (id: SheetTab, label: string) => (
    <button
      key={id}
      type="button"
      aria-current={sheet === id ? "page" : undefined}
      onClick={() => setSheet(id)}
      className={cn(
        "flex min-h-11 flex-1 items-center justify-center rounded-lg px-1 text-[11px] font-semibold",
        sheet === id ? "bg-accent/15 text-accent" : "text-muted",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-48 flex-1 touch-none bg-paper">
        <Canvas
          className="touch-none"
          frameloop={spin ? "always" : "demand"}
          dpr={isPhoneWebgl() ? [1, 1.5] : [1, 2]}
          camera={{ fov: 45, near: 0.1, far: 8000, position: [170, 214, 280] }}
          gl={{ antialias: !isPhoneWebgl(), alpha: false }}
          onCreated={({ gl }) => {
            gl.setClearColor("#e8eef4");
          }}
        >
          <color attach="background" args={["#e8eef4"]} />
          <hemisphereLight args={["#f8fafc", "#94a3b8", 0.55]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[180, 320, 220]} intensity={0.95} />
          <directionalLight position={[-140, 160, -80]} intensity={0.28} />
          <gridHelper args={[Math.max(240, rowLength * 3), 24, "#94a3b8", "#d5dee8"]} />
          <RackRow group={group} rowIndex={rowIndex} showPallets={showPallets} />
          {picks.map((pick) => {
            const selected = pick.bay === selectedBay && pick.level === levelIdx;
            return (
              <mesh
                key={`${pick.bay}:${pick.level}`}
                position={pick.position}
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedBayIndex(pick.bay);
                  setSelectedBeamLevelIdx(pick.level);
                }}
              >
                <boxGeometry args={pick.size} />
                <meshBasicMaterial transparent opacity={selected ? 0.35 : 0} depthWrite={false} color="#0e7490" />
              </mesh>
            );
          })}
          <FrameRig
            frameKey={`${group.id}:${rowIndex}:${recenter}`}
            height={group.uprightHeight}
            length={rowLength}
          />
          <OrbitControls
            makeDefault
            enableDamping
            enablePan={false}
            dampingFactor={0.08}
            autoRotate={spin}
            autoRotateSpeed={0.7}
            minDistance={40}
            maxDistance={4000}
            touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          />
          <BlockBrowserGestures />
        </Canvas>

        <div className="no-print pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <div className="pointer-events-auto">
            <button
              type="button"
              onClick={() => setSpecsOpen((open) => !open)}
              className="rounded-xl border border-border bg-background/92 px-3 py-2 text-xs font-semibold shadow-lg"
            >
              Rack specs
            </button>
            {specsOpen ? (
              <div className="mt-1 w-52 rounded-xl border border-border bg-background/95 p-2.5 text-xs shadow-xl">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold">
                    {group.name} · Row {rowIndex + 1}
                  </span>
                  <button type="button" className="text-accent" onClick={() => setRecenter((n) => n + 1)}>
                    Recenter
                  </button>
                </div>
                <dl className="grid grid-cols-2 gap-x-2 gap-y-1">
                  <div>
                    <dt className="text-[10px] text-muted">Height</dt>
                    <dd className="font-semibold text-accent">{formatInches(group.uprightHeight)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-muted">Beam</dt>
                    <dd className="font-semibold text-accent">{bay.beamLength}"</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-muted">Depth</dt>
                    <dd className="font-semibold">{group.uprightDepth}"</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-muted">Bays</dt>
                    <dd className="font-semibold">{group.baysPerRow}</dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </div>
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <span className="rounded-lg border border-border bg-background/92 px-2 py-1 text-xs font-bold text-accent shadow">
              {positions.toLocaleString()} pos
            </span>
            <button type="button" className={chip(showPallets)} onClick={() => setShowPallets(!showPallets)}>
              Pallets {showPallets ? "on" : "off"}
            </button>
            <button type="button" className={chip(spin)} onClick={() => setSpin((on) => !on)}>
              Spin {spin ? "on" : "off"}
            </button>
            <button type="button" className={chip(false)} onClick={() => setMode("drawing")}>
              2D drawing
            </button>
          </div>
        </div>

        <div className="no-print absolute top-24 right-2 flex flex-col gap-1.5">
          <Stepper label="Height" up="+1'" down="-1'" upLabel="+1 ft frame" downLabel="-1 ft frame" onUp={() => stepHeight(12)} onDown={() => stepHeight(-12)} />
          <Stepper label="Bays" up="+1" down="-1" upLabel="Add bay" downLabel="Remove bay" onUp={() => stepBays(1)} onDown={() => stepBays(-1)} />
        </div>

        <div className="no-print absolute inset-x-2 bottom-2 flex justify-center">
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-accent/50 bg-background/95 px-2 py-1.5 shadow-lg">
            <button
              type="button"
              aria-label="Previous row"
              className={cn(chip(false), "disabled:opacity-40")}
              disabled={rowIndex <= 0}
              onClick={() => setElevationRowIndex(rowIndex - 1)}
            >
              ←
            </button>
            <span className="px-1 text-xs font-bold whitespace-nowrap">Row {rowIndex + 1}</span>
            <button
              type="button"
              aria-label="Next row"
              className={cn(chip(false), "disabled:opacity-40")}
              disabled={rowIndex >= group.numRows - 1}
              onClick={() => setElevationRowIndex(rowIndex + 1)}
            >
              →
            </button>
            <span className="px-1 text-xs font-bold whitespace-nowrap text-accent">
              Bay {selectedBay + 1}
              {levelIdx !== null && bay.beamLevels[levelIdx] ? ` · L${levelIdx + 1} @ ${bay.beamLevels[levelIdx].height}"` : ""}
            </span>
            <button
              type="button"
              aria-label="Beam level down 2 inches"
              disabled={levelIdx === null}
              className={cn(chip(false), "disabled:opacity-40")}
              onClick={() => levelIdx !== null && nudgeBayBeamLevel(rowIndex, selectedBay, levelIdx, -2)}
            >
              ↓2"
            </button>
            <button
              type="button"
              aria-label="Beam level up 2 inches"
              disabled={levelIdx === null}
              className={cn(chip(false), "disabled:opacity-40")}
              onClick={() => levelIdx !== null && nudgeBayBeamLevel(rowIndex, selectedBay, levelIdx, 2)}
            >
              ↑2"
            </button>
            <button type="button" aria-label="Add a beam level" className={chip(false)} onClick={() => addBayBeamLevel(rowIndex, selectedBay)}>
              <Plus className="size-3.5" /> Lvl
            </button>
            <button
              type="button"
              aria-label="Remove the selected level"
              disabled={levelIdx === null || bay.beamLevels.length <= 1}
              className={cn(chip(false), "disabled:opacity-40")}
              onClick={() => levelIdx !== null && removeBayBeamLevel(rowIndex, selectedBay, levelIdx)}
            >
              <Minus className="size-3.5" /> Lvl
            </button>
            <button
              type="button"
              aria-label="Open field log"
              className={chip(sheet === "log")}
              onClick={() => setSheet("log")}
            >
              <ClipboardList className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      <section className="no-print flex h-52 max-h-52 shrink-0 flex-col border-t border-border bg-surface">
        <div className="flex shrink-0 gap-1 border-b border-border px-1 py-1">
          {sheetButton("dimensions", "Dimensions")}
          {sheetButton("beams", "Beam TOB")}
          {sheetButton("frame", "Frame specs")}
          {sheetButton("log", "Save / Log")}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5 text-xs">
          {sheet === "dimensions" ? (
            <DimensionsSheet
              group={group}
              bayLength={bay.beamLength}
              face={bay.beamLevels[0]?.faceHeight ?? '4"'}
              rating={rating}
              onName={(name) => patchActiveGroup({ name })}
              onHeight={(uprightHeight) => patchActiveGroup(withUprightHeight(group, uprightHeight))}
              onLength={(beamLength) => patchBay(rowIndex, selectedBay, { beamLength })}
              onLengthAll={() => patchBay(rowIndex, selectedBay, { beamLength: bay.beamLength }, "row")}
              onFace={(faceHeight) => patchBay(rowIndex, selectedBay, { faceHeight })}
              onFaceAll={() =>
                patchBay(rowIndex, selectedBay, { faceHeight: bay.beamLevels[0]?.faceHeight ?? '4"' }, "row")
              }
              onBays={(baysPerRow) => patchActiveGroup({ baysPerRow })}
              onDepth={(uprightDepth) => patchActiveGroup({ uprightDepth })}
            />
          ) : null}
          {sheet === "beams" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Bay {selectedBay + 1} · {bay.beamLevels.length} level{bay.beamLevels.length === 1 ? "" : "s"}
                </span>
                <button type="button" className={chip(false)} onClick={() => addBayBeamLevel(rowIndex, selectedBay)}>
                  <Plus className="size-3.5" /> Add level
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto">
                {Array.from({ length: group.baysPerRow }, (_, index) => {
                  const item = resolveBay(group, rowIndex, index);
                  return (
                    <button
                      key={index}
                      type="button"
                      className={chip(index === selectedBay)}
                      onClick={() => {
                        setSelectedBayIndex(index);
                        setSelectedBeamLevelIdx(null);
                      }}
                    >
                      Bay {index + 1} · {item.beamLength}" ({item.beamLevels.length})
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className={cn(chip(false), "flex-1")}
                  disabled={group.baysPerRow < 2}
                  onClick={() =>
                    copyBay(
                      Array.from({ length: group.baysPerRow }, (_, index) => index),
                      `Bay ${selectedBay + 1} copied to all bays`,
                    )
                  }
                >
                  Copy bay → all bays
                </button>
                <button
                  type="button"
                  className={cn(chip(false), "flex-1")}
                  disabled={selectedBay >= group.baysPerRow - 1}
                  onClick={() => copyBay([selectedBay + 1], `Bay ${selectedBay + 1} copied to bay ${selectedBay + 2}`)}
                >
                  Copy bay → next bay
                </button>
              </div>
              {bay.beamLevels.map((lvl, index) => {
                const prev = index === 0 ? 0 : bay.beamLevels[index - 1].height;
                return (
                  <div
                    key={`${index}:${lvl.height}`}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border bg-background px-2.5 py-2",
                      index === levelIdx ? "border-accent" : "border-border",
                    )}
                    onClick={() => setSelectedBeamLevelIdx(index)}
                  >
                    <div>
                      <div className="font-semibold">
                        L{index + 1} TOB {lvl.height}"
                      </div>
                      <div className="text-[10px] text-muted">
                        Vert gap {Math.max(0, lvl.height - prev)}" · Face {lvl.faceHeight}
                      </div>
                    </div>
                    <span className="flex gap-1">
                      <button
                        type="button"
                        aria-label={`Level ${index + 1} down 2 inches`}
                        className={chip(false)}
                        onClick={(event: ReactPointerEvent<HTMLButtonElement>) => {
                          event.stopPropagation();
                          nudgeBayBeamLevel(rowIndex, selectedBay, index, -2);
                          setSelectedBeamLevelIdx(index);
                        }}
                      >
                        -2"
                      </button>
                      <button
                        type="button"
                        aria-label={`Level ${index + 1} up 2 inches`}
                        className={chip(false)}
                        onClick={(event: ReactPointerEvent<HTMLButtonElement>) => {
                          event.stopPropagation();
                          nudgeBayBeamLevel(rowIndex, selectedBay, index, 2);
                          setSelectedBeamLevelIdx(index);
                        }}
                      >
                        +2"
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
          {sheet === "frame" ? (
            <FrameSheet group={group} onPatch={patchActiveGroup} />
          ) : null}
          {sheet === "log" ? (
            <LogSheet
              logs={logs}
              rowLabel={rowLabel}
              bayTag={bayTag}
              notes={notes}
              onRowLabel={setRowLabel}
              onBayTag={setBayTag}
              onNotes={setNotes}
              onSave={saveLog}
              onClear={() => {
                const store = browserStore();
                if (!store) return;
                if (!clearFieldLogs(store)) {
                  toast("Could not clear the field log");
                  return;
                }
                setLogs([]);
              }}
              onExport={() => downloadText("rackcraft-field-logs.csv", fieldLogsCsv(logs), "text/csv")}
              onCopyBom={async () => {
                try {
                  await navigator.clipboard.writeText(bomText());
                  toast("BOM copied");
                } catch {
                  toast("Could not copy the BOM");
                }
              }}
              onCsvBom={() => downloadText(`${group.name}-bom.csv`, bomCsv(), "text/csv")}
            />
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Stepper({
  label,
  up,
  down,
  upLabel,
  downLabel,
  onUp,
  onDown,
}: {
  label: string;
  up: string;
  down: string;
  upLabel: string;
  downLabel: string;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-border bg-background/92 p-1 shadow-lg">
      <span className="text-[9px] font-bold tracking-wide text-accent uppercase">{label}</span>
      <button type="button" aria-label={upLabel} className={chip(false)} onClick={onUp}>
        {up}
      </button>
      <button type="button" aria-label={downLabel} className={chip(false)} onClick={onDown}>
        {down}
      </button>
    </div>
  );
}

function DimensionsSheet({
  group,
  bayLength,
  face,
  rating,
  onName,
  onHeight,
  onLength,
  onLengthAll,
  onFace,
  onFaceAll,
  onBays,
  onDepth,
}: {
  group: ConfigGroup;
  bayLength: number;
  face: string;
  rating: string;
  onName: (name: string) => void;
  onHeight: (height: number) => void;
  onLength: (length: number) => void;
  onLengthAll: () => void;
  onFace: (face: string) => void;
  onFaceAll: () => void;
  onBays: (bays: number) => void;
  onDepth: (depth: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="col-span-2 block space-y-1">
        <span className="font-semibold">Group</span>
        <input
          aria-label="Group name"
          value={group.name}
          onChange={(event) => onName(event.target.value)}
          className="h-11 w-full rounded-lg border border-border bg-background px-2 sm:h-8"
        />
      </label>
      <label className="block space-y-1">
        <span className="flex justify-between font-semibold">
          Frame height <span className="text-accent">{formatInches(group.uprightHeight)}</span>
        </span>
        <input
          aria-label="Field frame height"
          type="range"
          min={48}
          max={480}
          step={12}
          value={Math.min(480, Math.max(48, group.uprightHeight))}
          onChange={(event) => onHeight(Number(event.target.value))}
          className="w-full accent-accent"
        />
      </label>
      <label className="block space-y-1">
        <span className="font-semibold">Beam length · bay</span>
        <NativeSelect aria-label="Field beam length" value={bayLength} onChange={(event) => onLength(Number(event.target.value))}>
          {BEAM_LENGTHS.map((len) => (
            <option key={len.value} value={len.value}>
              {len.label}
            </option>
          ))}
        </NativeSelect>
        <button type="button" className={cn(chip(false), "w-full")} onClick={onLengthAll}>
          Apply length to all bays
        </button>
      </label>
      <label className="block space-y-1">
        <span className="font-semibold">Beam face · bay</span>
        <NativeSelect aria-label="Field beam face" value={face} onChange={(event) => onFace(event.target.value)}>
          {FACE_HEIGHTS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </NativeSelect>
        <button type="button" className={cn(chip(false), "w-full")} onClick={onFaceAll}>
          Apply face height to all bays
        </button>
      </label>
      <div className="space-y-1">
        <span className="block font-semibold">Bays per row</span>
        <span className="flex items-center gap-1">
          <button type="button" aria-label="Fewer bays" className={chip(false)} onClick={() => onBays(Math.max(1, group.baysPerRow - 1))}>
            −
          </button>
          <span className="flex-1 text-center font-bold">{group.baysPerRow}</span>
          <button type="button" aria-label="More bays" className={chip(false)} onClick={() => onBays(Math.min(50, group.baysPerRow + 1))}>
            +
          </button>
        </span>
      </div>
      <label className="block space-y-1">
        <span className="font-semibold">Frame depth</span>
        <NativeSelect aria-label="Field frame depth" value={group.uprightDepth} onChange={(event) => onDepth(Number(event.target.value))}>
          {FRAME_DEPTHS.map((depth) => (
            <option key={depth.value} value={depth.value}>
              {depth.label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <p className="col-span-2 rounded-lg border border-border bg-background px-2 py-1.5 text-[11px] text-muted">
        <span className="font-semibold text-foreground">Beam capacity (UMH brochure): </span>
        {rating}. Values as printed. Verify with the supplier before loading.
      </p>
    </div>
  );
}

function FrameSheet({ group, onPatch }: { group: ConfigGroup; onPatch: (patch: Partial<ConfigGroup>) => void }) {
  const columnColors = colorOptions(UPRIGHT_COLOR_PRESETS, group.uprightColor);
  const beamColors = colorOptions(BEAM_COLOR_PRESETS, group.beamColor);
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="block space-y-1">
        <span className="font-semibold">Row configuration</span>
        <NativeSelect
          aria-label="Field row type"
          value={group.rowMultiplicity}
          onChange={(event) => onPatch({ rowMultiplicity: Number(event.target.value) as RowMultiplicity })}
        >
          {ROW_TYPES.map((row) => (
            <option key={row.value} value={row.value}>
              {row.label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="block space-y-1">
        <span className="font-semibold">Flue spacer</span>
        <NativeSelect
          aria-label="Field flue spacer"
          value={group.rowSpacerLength}
          onChange={(event) => onPatch({ rowSpacerLength: Number(event.target.value) })}
        >
          {FLUE_GAPS.map((gap) => (
            <option key={gap} value={gap}>
              {gap}" spacer
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="block space-y-1">
        <span className="font-semibold">Upright color</span>
        <NativeSelect
          aria-label="Field upright color"
          value={group.uprightColor}
          onChange={(event) => onPatch({ uprightColor: event.target.value })}
        >
          {columnColors.map((color) => (
            <option key={color.hex} value={color.hex}>
              {color.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="block space-y-1">
        <span className="font-semibold">Beam color</span>
        <NativeSelect
          aria-label="Field beam color"
          value={group.beamColor}
          onChange={(event) => onPatch({ beamColor: event.target.value })}
        >
          {beamColors.map((color) => (
            <option key={color.hex} value={color.hex}>
              {color.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="col-span-2 block space-y-1">
        <span className="font-semibold">Decking</span>
        <NativeSelect
          aria-label="Field decking"
          value={group.deckingType}
          onChange={(event) => onPatch({ deckingType: event.target.value as ConfigGroup["deckingType"] })}
        >
          {DECKING_TYPES.map((deck) => (
            <option key={deck} value={deck}>
              {deck}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="col-span-2 flex items-center gap-2 rounded-lg border border-border bg-background px-2 py-2">
        <input
          type="checkbox"
          checked={group.hasColumnProtectors}
          onChange={(event) => onPatch({ hasColumnProtectors: event.target.checked })}
          className="accent-accent"
        />
        <span className="font-semibold">Column guard boots (12" high)</span>
      </label>
    </div>
  );
}

function colorOptions(presets: { name: string; hex: string }[], current: string) {
  if (presets.some((preset) => preset.hex.toLowerCase() === current.toLowerCase())) return presets;
  return [{ name: "Current", hex: current }, ...presets];
}

function LogSheet({
  logs,
  rowLabel,
  bayTag,
  notes,
  onRowLabel,
  onBayTag,
  onNotes,
  onSave,
  onClear,
  onExport,
  onCopyBom,
  onCsvBom,
}: {
  logs: FieldLog[];
  rowLabel: string;
  bayTag: string;
  notes: string;
  onRowLabel: (value: string) => void;
  onBayTag: (value: string) => void;
  onNotes: (value: string) => void;
  onSave: () => void;
  onClear: () => void;
  onExport: () => void;
  onCopyBom: () => void;
  onCsvBom: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="space-y-1.5 rounded-xl border border-border bg-background p-2.5">
        <div className="font-semibold text-accent">Log rack inspection</div>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="block">
            <span className="text-[10px] text-muted">Row / location</span>
            <input
              aria-label="Field log row"
              value={rowLabel}
              onChange={(event) => onRowLabel(event.target.value)}
              className="h-11 w-full rounded-lg border border-border bg-surface px-2 sm:h-8"
            />
          </label>
          <label className="block">
            <span className="text-[10px] text-muted">Bay ID tag</span>
            <input
              aria-label="Field log bay tag"
              value={bayTag}
              onChange={(event) => onBayTag(event.target.value)}
              className="h-11 w-full rounded-lg border border-border bg-surface px-2 sm:h-8"
            />
          </label>
        </div>
        <textarea
          aria-label="Field inspection notes"
          rows={2}
          value={notes}
          placeholder="Standard teardrop uprights, wire mesh decks intact."
          onChange={(event) => onNotes(event.target.value)}
          className="w-full rounded-lg border border-border bg-surface px-2 py-1"
        />
        <button type="button" className={cn(chip(true), "w-full")} onClick={onSave}>
          Save configuration to field log
        </button>
      </div>
      <div className="space-y-1.5 rounded-xl border border-border bg-background p-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-accent">Saved logs ({logs.length})</span>
          <span className="flex gap-1">
            <button type="button" className={chip(false)} onClick={onExport} disabled={logs.length === 0}>
              CSV
            </button>
            <button type="button" className={chip(false)} onClick={onClear} disabled={logs.length === 0}>
              <RefreshCw className="size-3" /> Clear
            </button>
          </span>
        </div>
        {logs.length === 0 ? <p className="text-muted">Nothing logged on this device yet.</p> : null}
        {logs.slice(0, 12).map((log) => (
          <article key={log.id} className="rounded-lg border border-border px-2 py-1.5">
            <div className="font-semibold">
              {log.projectName} · {log.rowLabel} · {log.bayTag}
            </div>
            <div className="text-[10px] text-muted">
              {log.uprightHeight}" frame · {log.beamLength}" beam · levels {log.levels.join(", ")}
              {log.notes ? ` · ${log.notes}` : ""}
            </div>
          </article>
        ))}
      </div>
      <div className="flex gap-1.5">
        <button type="button" className={cn(chip(false), "flex-1")} onClick={onCopyBom}>
          Copy BOM
        </button>
        <button type="button" className={cn(chip(false), "flex-1")} onClick={onCsvBom}>
          BOM CSV
        </button>
      </div>
      <p className="text-[10px] text-muted">
        Counts come from this studio design. Cloud sign-in stays in RackCraft Mobile. This log is saved on this device.
      </p>
    </div>
  );
}
