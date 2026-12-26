export interface FieldLog {
  id: string;
  savedAt: string;
  projectName: string;
  groupId: string;
  groupName: string;
  rowLabel: string;
  bayTag: string;
  notes: string;
  uprightHeight: number;
  uprightDepth: number;
  beamLength: number;
  baysPerRow: number;
  levels: number[];
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const FIELD_LOG_KEY = "rackcraft-studio-field-logs";

function isFieldLog(value: unknown): value is FieldLog {
  if (!value || typeof value !== "object") return false;
  const log = value as Partial<FieldLog>;
  return (
    typeof log.id === "string" &&
    typeof log.savedAt === "string" &&
    typeof log.projectName === "string" &&
    typeof log.groupId === "string" &&
    typeof log.rowLabel === "string" &&
    typeof log.bayTag === "string" &&
    typeof log.notes === "string" &&
    typeof log.uprightHeight === "number" &&
    Array.isArray(log.levels)
  );
}

export function readFieldLogs(store: KeyValueStore): FieldLog[] {
  try {
    const raw = store.getItem(FIELD_LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isFieldLog);
  } catch {
    return [];
  }
}

export function writeFieldLog(
  store: KeyValueStore,
  entry: Omit<FieldLog, "id" | "savedAt">,
  now = new Date(),
): { ok: boolean; logs: FieldLog[] } {
  const next: FieldLog = {
    ...entry,
    id: String(now.getTime()),
    savedAt: now.toISOString(),
  };
  const all = [next, ...readFieldLogs(store)].slice(0, 200);
  try {
    store.setItem(FIELD_LOG_KEY, JSON.stringify(all));
    return { ok: true, logs: all };
  } catch {
    return { ok: false, logs: readFieldLogs(store) };
  }
}

export function clearFieldLogs(store: KeyValueStore): boolean {
  try {
    store.setItem(FIELD_LOG_KEY, "[]");
    return true;
  } catch {
    return false;
  }
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function csvTable(rows: (string | number)[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export function fieldLogsCsv(logs: FieldLog[]): string {
  const header = [
    "savedAt",
    "projectName",
    "groupId",
    "groupName",
    "rowLabel",
    "bayTag",
    "notes",
    "uprightHeight",
    "uprightDepth",
    "beamLength",
    "baysPerRow",
    "levels",
  ];
  const rows = logs.map((log) =>
    [
      log.savedAt,
      log.projectName,
      log.groupId,
      log.groupName,
      log.rowLabel,
      log.bayTag,
      log.notes,
      log.uprightHeight,
      log.uprightDepth,
      log.beamLength,
      log.baysPerRow,
      log.levels.join(" "),
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}
