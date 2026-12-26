import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clearFieldLogs, csvTable, fieldLogsCsv, readFieldLogs, writeFieldLog, type KeyValueStore } from "./field-log.ts";

function memoryStore(): KeyValueStore & { dump: Record<string, string> } {
  const dump: Record<string, string> = {};
  return {
    dump,
    getItem: (key) => (key in dump ? dump[key] : null),
    setItem: (key, value) => {
      dump[key] = value;
    },
  };
}

const entry = {
  projectName: "Terribles",
  groupId: "A1",
  groupName: "A1",
  rowLabel: "Row 1",
  bayTag: "A",
  notes: "Wire decks intact",
  uprightHeight: 192,
  uprightDepth: 42,
  beamLength: 96,
  baysPerRow: 2,
  levels: [48, 96, 144],
};

describe("field logs", () => {
  it("prepends a log and reads it back", () => {
    const store = memoryStore();
    const when = new Date("2026-12-19T18:00:00.000Z");
    const result = writeFieldLog(store, entry, when);
    assert.equal(result.ok, true);
    assert.equal(result.logs.length, 1);
    assert.equal(result.logs[0].id, String(when.getTime()));
    assert.equal(readFieldLogs(store)[0].notes, "Wire decks intact");
    assert.equal(readFieldLogs(store)[0].levels[2], 144);
  });

  it("ignores a corrupt store and clears back to empty", () => {
    const store = memoryStore();
    store.setItem("rackcraft-studio-field-logs", "{");
    assert.deepEqual(readFieldLogs(store), []);
    writeFieldLog(store, entry, new Date("2026-12-19T18:00:00.000Z"));
    clearFieldLogs(store);
    assert.deepEqual(readFieldLogs(store), []);
  });

  it("quotes commas in the csv", () => {
    const csv = fieldLogsCsv([
      {
        ...entry,
        id: "1",
        savedAt: "2026-12-19T18:00:00.000Z",
        notes: "bent, left upright",
      },
    ]);
    assert.match(csv, /"bent, left upright"/);
    assert.match(csv, /48 96 144/);
  });

  it("keeps the previous logs when storage refuses the write", () => {
    const store = memoryStore();
    writeFieldLog(store, entry, new Date("2026-12-19T18:00:00.000Z"));
    store.setItem = () => {
      throw new Error("quota");
    };
    const result = writeFieldLog(
      store,
      { ...entry, notes: "new" },
      new Date("2026-12-19T19:00:00.000Z"),
    );
    assert.equal(result.ok, false);
    assert.equal(result.logs.length, 1);
    assert.equal(result.logs[0].notes, "Wire decks intact");
    assert.equal(clearFieldLogs(store), false);
  });

  it("quotes a thousands separator in a BOM cell", () => {
    const csv = csvTable([
      ["qty", "description"],
      [2, "5,000 lb"],
    ]);
    assert.match(csv, /"5,000 lb"/);
  });
});
