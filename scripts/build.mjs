// archive/ → data/*.csv. Offline: reads only archive/, and checks every file against the
// sha256 recorded in archive/sources.json before parsing it.
//
//   npm install && node scripts/build.mjs
//
// Three outputs:
//   data/national-by-hazard.csv        one row per year and event type (NWS annual summary)
//   data/state-totals.csv              one row per year and state/area, all hazards
//   data/state-fatalities-by-hazard.csv one row per year, state/area and hazard report
// Every check below throws: a failed check stops the build rather than publishing.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { YEARS, HAZARD_REPORTS } from "./config.mjs";
import { loadPdfjs, pageRows, parseYear } from "./national.mjs";
import { parseHazardByState, parseStateSummary } from "./state.mjs";
import { AREAS, HAZARD_MAP } from "./areas.mjs";
import { toCsv } from "./csv.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = join(ROOT, "archive");
const DATA = join(ROOT, "data");
const sources = JSON.parse(readFileSync(join(ARCHIVE, "sources.json"), "utf8"));
const byPath = new Map(sources.files.filter((f) => f.path).map((f) => [f.path, f]));

function archived(path) {
  const rec = byPath.get(path);
  if (!rec) throw new Error(`${path} is not in archive/sources.json`);
  const buf = readFileSync(join(ARCHIVE, path));
  if (createHash("sha256").update(buf).digest("hex") !== rec.sha256) throw new Error(`${path}: sha256 does not match archive/sources.json`);
  return buf;
}

const { getDocument } = await loadPdfjs();
async function rowsOf(buf) {
  const doc = await getDocument({ data: new Uint8Array(buf), useSystemFonts: false, verbosity: 0 }).promise;
  const rows = [];
  for (let p = 1; p <= doc.numPages; p++) rows.push(...(await pageRows(doc, p)));
  return rows;
}

// Hand-checked inconsistencies in the source documents, published as printed.
// lightning06.pdf: the "Outside/Open Areas" column of the state rows sums to 17, the total
// row says 16, so the state rows sum to 48 against a printed total of 47.
const SOURCE_ERRATA = { "lightning06.pdf": { states_sum: 48 } };

// Hand-checked differences between NWS's own tables, found by this build and published as
// printed (see README "How the tables reconcile"). Any difference not listed here, or a
// listed one that changes, stops the build.
// State summary total vs national summary total: [fatalities state, national, injuries state, national].
export const STATE_VS_NATIONAL = {
  2002: [540, 540, 3089, 3090],
  2003: [432, 438, 2916, 2924],
  2004: [363, 369, 2404, 2428],
  2005: [1450, 1451, 1832, 1834],
  2006: [565, 567, 3485, 3492],
};
// Per-hazard report total vs the matching national rows: [report total, national].
export const HAZARD_VS_NATIONAL = {
  "wind|2005": [22, 23],
  "lightning|2006": [47, 48], // the state rows sum to 48, which matches national
  "tornado|2006": [66, 67],
  "wind|2006": [39, 40],
  "flood|2017": [136, 116],
  "tropical-cyclone|2021": [3, 12],
  "wind|2021": [56, 57],
  "tropical-cyclone|2022": [96, 116],
};
// State/area-years where the hazard reports exceed the state summary (or the area is
// missing from it).
export const PART_ABOVE_TOTAL = [
  "2003|AS: 4 hazard deaths but no row in the state summary",
  "2003|AM: 2 hazard deaths but no row in the state summary",
  "2006|AS: 1 hazard deaths but no row in the state summary",
  "2017|PR: hazard reports sum to 22, state summary says 5",
];

const yy = (y) => String(y).slice(2);
const national = [];
const nationalTotals = new Map();
const stateTotals = [];
const stateHazard = [];
const reconciliation = [];
const notes = [];

for (const year of YEARS) {
  // 1. National table (ported parser and checks).
  const sumDoc = `sum${yy(year)}.pdf`;
  const { rows: natRows } = await parseYear(year, archived(`summaries/${sumDoc}`), sumDoc);
  const natTotal = natRows.find((r) => r.is_total);
  nationalTotals.set(year, natTotal);
  for (const r of natRows) if (!r.is_total) national.push(r);
  const natFat = (labels) => natRows.filter((r) => !r.is_total && labels.includes(r.hazard_id)).reduce((a, r) => a + r.fatalities, 0);

  // 2. State summary.
  const stDoc = `state${yy(year)}.pdf`;
  const st = parseStateSummary(await rowsOf(archived(`state/${stDoc}`)), stDoc);
  const codesThisYear = new Set();
  for (const r of st.rows) {
    const area = AREAS[r.code];
    if (!area) throw new Error(`${stDoc}: unknown area code ${r.code}`);
    if (r.name && r.name !== area.source_name) throw new Error(`${stDoc}: ${r.code} named ${JSON.stringify(r.name)}, expected ${JSON.stringify(area.source_name)}`);
    codesThisYear.add(r.code);
    stateTotals.push({ year, state_code: r.code, state: area.name, area_type: area.type, fatalities: r.fatalities, injuries: r.injuries, property_damage_musd: r.property_damage_musd, crop_damage_musd: r.crop_damage_musd, total_damage_musd: r.total_damage_musd, source_document: stDoc });
  }
  // The state table's own total row against its rows, and against the national summary.
  const [tF, tI, tP, tC, tD] = st.total;
  const sF = st.rows.reduce((a, r) => a + r.fatalities, 0);
  const sI = st.rows.reduce((a, r) => a + r.injuries, 0);
  if (sF !== tF || sI !== tI) throw new Error(`${stDoc}: rows sum to ${sF} deaths / ${sI} injuries, total row says ${tF} / ${tI}`);
  {
    const got = [tF, natTotal.fatalities, tI, natTotal.injuries];
    const want = STATE_VS_NATIONAL[year] ?? [natTotal.fatalities, natTotal.fatalities, natTotal.injuries, natTotal.injuries];
    if (got.join() !== want.join()) throw new Error(`${year}: state vs national totals ${got.join("/")}, expected ${want.join("/")}`);
  }
  reconciliation.push({ year, check: "state-total", nws_state_total: tF, sum_of_states: sF, national: natTotal.fatalities, injuries_state_total: tI, injuries_national: natTotal.injuries });

  // 3. Per-hazard state tables.
  for (const h of HAZARD_REPORTS) {
    const doc = `${h.file(year)}${yy(year)}.pdf`;
    const buf = archived(`hazards/${doc}`);
    const rows = await rowsOf(buf);
    if (rows.length === 0) {
      notes.push({ year, hazard: h.id, document: doc, note: "no extractable text (drawn as graphics); not extracted" });
      continue;
    }
    const t = parseHazardByState(rows, doc, SOURCE_ERRATA[doc]);
    if (!t) throw new Error(`${doc}: no "fatalities by state and location" table`);
    for (const code of t.byState.keys()) {
      if (!AREAS[code]) throw new Error(`${doc}: unknown area code ${code}`);
    }
    const codes = new Set([...codesThisYear, ...t.byState.keys()]);
    for (const code of [...codes].sort()) {
      stateHazard.push({ year, state_code: code, state: AREAS[code].name, area_type: AREAS[code].type, hazard: h.id, fatalities: t.byState.get(code) ?? 0, source_document: doc });
    }
    const statesSum = [...t.byState.values()].reduce((a, b) => a + b, 0);
    {
      const nat = natFat(HAZARD_MAP[h.id]);
      const want = HAZARD_VS_NATIONAL[`${h.id}|${year}`] ?? [nat, nat];
      if (t.total !== want[0] || nat !== want[1]) throw new Error(`${doc}: report total ${t.total} vs national ${nat}, expected ${want.join(" vs ")}`);
    }
    reconciliation.push({ year, check: h.id, report_total: t.total, states_sum: statesSum, national: natFat(HAZARD_MAP[h.id]), national_rows: HAZARD_MAP[h.id].join("+") });
  }
}

// Cross-table checks: no part above its total.
const stKey = new Map(stateTotals.map((r) => [`${r.year}|${r.state_code}`, r]));
const partSums = new Map();
for (const r of stateHazard) {
  const k = `${r.year}|${r.state_code}`;
  partSums.set(k, (partSums.get(k) ?? 0) + r.fatalities);
}
const overs = [];
for (const [k, v] of partSums) {
  const tot = stKey.get(k);
  if (!tot) { if (v > 0) overs.push(`${k}: ${v} hazard deaths but no row in the state summary`); continue; }
  if (v > tot.fatalities) overs.push(`${k}: hazard reports sum to ${v}, state summary says ${tot.fatalities}`);
}

// Keys unique.
const uniq = (rows, f, name) => { const s = new Set(); for (const r of rows) { const k = f(r); if (s.has(k)) throw new Error(`${name}: duplicate key ${k}`); s.add(k); } };
uniq(national, (r) => `${r.year}|${r.hazard}`, "national-by-hazard");
uniq(stateTotals, (r) => `${r.year}|${r.state_code}`, "state-totals");
uniq(stateHazard, (r) => `${r.year}|${r.state_code}|${r.hazard}`, "state-fatalities-by-hazard");

national.sort((a, b) => a.year - b.year || a.hazard.localeCompare(b.hazard));
stateTotals.sort((a, b) => a.year - b.year || a.state_code.localeCompare(b.state_code));
stateHazard.sort((a, b) => a.year - b.year || a.state_code.localeCompare(b.state_code) || a.hazard.localeCompare(b.hazard));

mkdirSync(DATA, { recursive: true });
writeFileSync(join(DATA, "national-by-hazard.csv"), toCsv(national, ["year", "hazard_category", "hazard", "hazard_id", "fatalities", "injuries", "property_damage_musd", "crop_damage_musd", "total_damage_musd", "source_document"]));
writeFileSync(join(DATA, "state-totals.csv"), toCsv(stateTotals, ["year", "state_code", "state", "area_type", "fatalities", "injuries", "property_damage_musd", "crop_damage_musd", "total_damage_musd", "source_document"]));
writeFileSync(join(DATA, "state-fatalities-by-hazard.csv"), toCsv(stateHazard, ["year", "state_code", "state", "area_type", "hazard", "fatalities", "source_document"]));
mkdirSync(join(ROOT, ".cache"), { recursive: true });
writeFileSync(join(ROOT, ".cache", "reconciliation.json"), JSON.stringify({ reconciliation, not_extracted: notes, part_above_total: overs }, null, 2) + "\n");

console.log(`national-by-hazard.csv ${national.length} rows; state-totals.csv ${stateTotals.length}; state-fatalities-by-hazard.csv ${stateHazard.length}`);
console.log(`not extracted: ${notes.map((n) => n.document).join(", ") || "none"}`);
if (overs.join("\n") !== PART_ABOVE_TOTAL.join("\n")) throw new Error("part-above-total check changed:\n  " + overs.join("\n  "));
if (notes.map((n) => n.document).join() !== "cold97.pdf") throw new Error("unexpected set of documents not extracted");
