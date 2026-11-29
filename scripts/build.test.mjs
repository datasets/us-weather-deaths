// Tests: npm test (node --test scripts/build.test.mjs)
// Unit tests of the national parser are ported from the earlier DataPressr build; the data
// tests read the published CSVs. Run after `node scripts/build.mjs`.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cellNumber, hazardId, selectTableRows, calibrateColumns, assignColumns, CATEGORIES, expectedEvents } from "./national.mjs";
import { stateLabel } from "./state.mjs";
import { toCsv } from "./csv.mjs";
import { YEARS } from "./config.mjs";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const sources = JSON.parse(readFileSync(join(here, "archive", "sources.json"), "utf8"));


/**
 * A small RFC 4180 reader, so the tests read what the file actually says.
 *
 * Deliberately not a plain `split(",")`, so a quoted field can never shift the columns.
 */
function parseCsv(text) {
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows.at(-1);
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (text[i + 1] === '"') (row[row.length - 1] += '"'), i++;
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else row[row.length - 1] += c;
  }
  if (rows.at(-1).length === 1 && rows.at(-1)[0] === "") rows.pop();
  return rows;
}

function readCsv(name) {
  const [cols, ...lines] = parseCsv(readFileSync(join(here, "data", name), "utf8"));
  return lines.map((v) => {
    assert.equal(v.length, cols.length, `row does not have ${cols.length} fields: ${v.join("|")}`);
    return Object.fromEntries(v.map((x, i) => [cols[i], x]));
  });
}

const hazards = readCsv("national-by-hazard.csv");
const states = readCsv("state-totals.csv");
const stateHazard = readCsv("state-fatalities-by-hazard.csv");

/** Build an Item[] row the way pageRows does, from [rightEdge, text] pairs. */
function row(y, cells) {
  return cells.map(([right, text]) => ({ x: right - 10, right, y, text }));
}


// --- cellNumber -------------------------------------------------------------

test("cellNumber reads plain and comma-grouped figures", () => {
  assert.equal(cellNumber("0"), 0);
  assert.equal(cellNumber("1,945.16"), 1945.16);
  assert.equal(cellNumber(" 67 "), 67);
});

test("cellNumber strips the legacy total row's currency and millions furniture", () => {
  assert.equal(cellNumber("$9,557.5"), 9557.5);
  assert.equal(cellNumber("10,785.6M"), 10785.6);
});

test("cellNumber refuses anything that is not a figure", () => {
  for (const s of ["", "}", "$", "M", "Tornado", "5/13/2016", "1 / 6", "12a", "-4"]) {
    assert.equal(cellNumber(s), undefined, `${JSON.stringify(s)} should not parse as a figure`);
  }
});

// --- hazardId ---------------------------------------------------------------

test("hazardId slugs a label", () => {
  assert.equal(hazardId("Flash Flood"), "flash-flood");
  assert.equal(hazardId("Small Stream/Urban Flood"), "small-stream-urban-flood");
});

test("hazardId folds only the two spelling changes, and nothing else", () => {
  assert.equal(hazardId("Tstm Wind"), hazardId("Thunderstorm Wind"));
  assert.equal(hazardId("Tropical Storm/Hurricane"), hazardId("Tropical Storm / Hurricane"));
  // Events the source starts or stops reporting are NOT folded into a neighbour.
  assert.notEqual(hazardId("Small Stream/Urban Flood"), hazardId("Flash Flood"));
  assert.notEqual(hazardId("Rip Current"), hazardId("Coastal Storm"));
});

// --- selectTableRows --------------------------------------------------------

const HEADER_MODERN = row(538, [
  [116, "Weather Event"],
  [276, "Fatalities"],
  [349, "Injuries"],
  [420, "Property"],
  [492, "Crop"],
  [565, "Total"],
]);

const MODERN_ANCHORS = [276, 348, 420, 492, 564];

function dataRow(y, label, values) {
  const cells = [[100, label]];
  values.forEach((v, i) => cells.push([MODERN_ANCHORS[i], String(v)]));
  return row(y, cells);
}

function modernTable(extra = []) {
  const out = [HEADER_MODERN, row(500, [[101, "Convection"]])];
  let y = 480;
  for (const [label, values] of [
    ["Lightning", [20, 96, 22.6, 0.02, 22.62]],
    ["Tornado", [67, 260, 1945.16, 3.37, 1948.53]],
    ["Hail", [0, 6, 60.58, 2.3, 62.88]],
    ["Cold", [25, 1, 0.01, 0, 0.01]],
    ["Heat", [100, 377, 0, 0, 0]],
    ["Rain", [4, 1, 0.91, 0.01, 0.92]],
    ["Fog", [0, 0, 0.09, 0, 0.09]],
    ["Ice", [0, 0, 3.21, 1.04, 4.25]],
    ["Tsunami", [0, 0, 1.02, 0, 1.02]],
    ["Waterspout", [0, 0, 0, 0, 0]],
    ["Mud Slide", [3, 0, 51.33, 0.01, 51.34]],
  ]) {
    out.push(dataRow((y -= 15), label, values));
  }
  out.push(...extra);
  out.push(dataRow(200, "Total", [219, 741, 2085.91, 6.75, 2092.66]));
  return out;
}

test("selectTableRows starts at the header and stops at the total row", () => {
  const before = row(600, [[200, "Summary of 2025 Weather Events, Fatalities,"]]);
  const after = row(100, [[100, "0 to 9"], [246, "34"], [323, "17"], [401, "1"], [478, "52"], [556, "8.06"]]);
  const { rows, layout } = selectTableRows([before, ...modernTable(), after]);
  assert.equal(layout, "modern");
  assert.equal(rows.at(-1).label, "Total");
  assert.ok(!rows.some((r) => r.label === "0 to 9"), "the age table must not be read into the hazard table");
});

test("selectTableRows ignores the title line that also says 'Weather Events, Fatalities'", () => {
  // The legacy layout wraps its title this way, and matching it reads the table from the
  // wrong place. This is the first way the parser failed.
  const title = row(600, [[200, "Summary of 1997 Weather Events, Fatalities,"]]);
  const { rows } = selectTableRows([title, ...modernTable()]);
  assert.equal(rows[0].label, "Convection");
});

test("selectTableRows reads the legacy layout as legacy", () => {
  const header = row(495, [
    [73, "Weather Event"],
    [184, "Fatalities"],
    [277, "Injuries"],
    [385, "Damage (M)"],
    [474, "Damage (M)"],
    [565, "Damage (M)"],
  ]);
  const { layout } = selectTableRows([header, row(480, [[91, "Convection"]]), ...modernTable().slice(2)]);
  assert.equal(layout, "legacy");
});

test("selectTableRows throws rather than reading a table with no total row", () => {
  assert.throws(() => selectTableRows(modernTable().slice(0, -1)), /no total row/);
});

test("selectTableRows throws if a row with figures precedes the first category", () => {
  const stray = dataRow(499, "Lightning", [1, 2, 3, 4, 7]);
  assert.throws(() => selectTableRows([HEADER_MODERN, stray, ...modernTable().slice(1)]), /precedes the first category/);
});

// --- calibrateColumns / assignColumns ---------------------------------------

test("calibrateColumns finds the five right edges", () => {
  const { rows } = selectTableRows(modernTable());
  assert.deepEqual(calibrateColumns(rows), [276, 348, 420, 492, 564]);
});

test("calibrateColumns refuses a table too small to calibrate from", () => {
  const { rows } = selectTableRows(modernTable());
  assert.throws(() => calibrateColumns(rows.slice(0, 4)), /too few to calibrate/);
});

test("assignColumns places right-aligned figures whatever their width", () => {
  const anchors = [276, 348, 420, 492, 564];
  // A four-digit count starts further left but still ends at the column's right edge. This is
  // the 2005 tropical-cyclone row; its right edges are the real ones from that PDF, which sit
  // up to 6.75pt off the anchors — left-edge matching is what mis-assigns them.
  const rights = [270.4, 345.9, 415.2, 494.6, 560.8];
  const values = [1016, 130, 93064.4, 2075.2, 95139.6];
  const wide = { label: "Tropical Storm / Hurricane", figures: rights.map((r, i) => ({ value: values[i], right: r })) };
  assert.deepEqual(assignColumns(wide, anchors).values, values);
});

test("assignColumns keeps the braced flood subtotal instead of swallowing it", () => {
  const anchors = [179, 273, 390, 480, 565];
  const riverFlood = {
    label: "River Flood",
    figures: [
      { value: 29, right: 179 },
      { value: 118, right: 214 }, // the brace's Flood-category subtotal
      { value: 60, right: 273 },
      { value: 525, right: 306 }, // ditto, for injuries
      { value: 6016.1, right: 390 },
      { value: 91, right: 480 },
      { value: 6107.1, right: 565 },
    ],
  };
  const got = assignColumns(riverFlood, anchors);
  assert.deepEqual(got.values, [29, 60, 6016.1, 91, 6107.1]);
  assert.deepEqual(got.extra.map((e) => e.value), [118, 525]);
});

test("assignColumns throws when a column has no figure", () => {
  const anchors = [276, 348, 420, 492, 564];
  const short = { label: "Hail", figures: [276, 348, 420].map((r, i) => ({ value: i, right: r })) };
  assert.throws(() => assignColumns(short, anchors), /no figure for crop, total/);
});

// --- toCsv ------------------------------------------------------------------

test("toCsv quotes only what needs quoting and ends with a newline", () => {
  const out = toCsv([{ a: "x,y", b: 1 }, { a: "plain", b: "" }], ["a", "b"]);
  assert.equal(out, 'a,b\n"x,y",1\nplain,\n');
});

// --- the published data -----------------------------------------------------

// --- the archive --------------------------------------------------------------

test("every archived file hashes to what archive/sources.json says", () => {
  const files = sources.files.filter((f) => f.path);
  assert.equal(files.length, 2 + YEARS.length * 10); // terms, hub page, and 10 PDFs a year
  for (const f of files) {
    const buf = readFileSync(join(here, "archive", f.path));
    assert.equal(createHash("sha256").update(buf).digest("hex"), f.sha256, f.path);
  }
});

// --- the national table (ported checks) ------------------------------------------

// Read off the archived PDFs by hand: the only assertions anchored outside the build.
const HAND_READ = [
  // year, hazard, fatalities, injuries, property, crop, total
  [1997, "Tornado", 67, 1033, 730.7, 5.8, 736.5], // legacy layout
  [2005, "Tropical Storm/Hurricane", 1016, 130, 93064.4, 2075.2, 95139.6], // four-digit count
  [2007, "Lightning", 45, 138, 82.06, 0.06, 82.12], // first modern year
  [2025, "Tornado", 67, 260, 1945.16, 3.37, 1948.53], // newest year
];

test("published national values match figures read off the PDFs by hand", () => {
  for (const [year, hazard, fatalities, injuries, property, crop, total] of HAND_READ) {
    const row = hazards.find((h) => Number(h.year) === year && h.hazard === hazard);
    assert.ok(row, `no row for ${year} ${hazard}`);
    assert.deepEqual(
      [row.fatalities, row.injuries, row.property_damage_musd, row.crop_damage_musd, row.total_damage_musd].map(Number),
      [fatalities, injuries, property, crop, total],
      `${year} ${hazard}`,
    );
  }
});

// The source's own yearly totals (printed total rows), read by hand.
const NATIONAL_TOTALS = { 1997: [600, 3799], 2016: [458, 1276], 2024: [1084, 1482] };

test("national event rows sum to the source's printed yearly totals", () => {
  for (const [year, [f, i]] of Object.entries(NATIONAL_TOTALS)) {
    const rows = hazards.filter((h) => h.year === year);
    assert.equal(rows.reduce((a, h) => a + Number(h.fatalities), 0), f, `${year} fatalities`);
    assert.equal(rows.reduce((a, h) => a + Number(h.injuries), 0), i, `${year} injuries`);
  }
});

test("every year publishes exactly the event labels the source is known to report", () => {
  for (const year of YEARS) {
    const got = new Set(hazards.filter((h) => Number(h.year) === year).map((h) => h.hazard));
    assert.deepEqual([...got].sort(), [...expectedEvents(year)].sort(), `year ${year}`);
  }
});

test("property and crop damage add up to the row's own total in every row", () => {
  for (const h of [...hazards, ...states]) {
    const sum = Number(h.property_damage_musd) + Number(h.crop_damage_musd);
    assert.ok(Math.abs(sum - Number(h.total_damage_musd)) <= 0.105, `${h.year} ${h.hazard ?? h.state_code}`);
  }
});

test("every category is one the source uses; no label carries table furniture", () => {
  for (const h of hazards) {
    assert.ok(CATEGORIES.includes(h.hazard_category), `${h.year} ${h.hazard}: ${h.hazard_category}`);
    assert.match(h.hazard, /^[A-Za-z][A-Za-z ./'-]*$/);
  }
});

test("hazard_id collapses exactly the two documented spelling changes", () => {
  const byId = new Map();
  for (const h of hazards) {
    if (!byId.has(h.hazard_id)) byId.set(h.hazard_id, new Set());
    byId.get(h.hazard_id).add(h.hazard);
  }
  const merged = [...byId].filter(([, labels]) => labels.size > 1).map(([id]) => id).sort();
  assert.deepEqual(merged, ["thunderstorm-wind", "tropical-storm-hurricane"]);
});

// --- the state tables -------------------------------------------------------------

test("stateLabel reads codes with and without names, and wrapped names", () => {
  assert.deepEqual(stateLabel("AK (Alaska)"), { code: "AK", name: "Alaska" });
  assert.deepEqual(stateLabel("AK"), { code: "AK", name: "" });
  assert.equal(stateLabel("DC (District of").code, "DC");
  assert.equal(stateLabel("Lightning"), null);
});

// Read off the archived state PDFs by hand.
const STATE_HAND_READ = [
  // year, code, fatalities, injuries, property, crop, total  (stateYY.pdf)
  [1997, "AR", 31, 456, 284.8, 1.1, 285.9],
  [2024, "AZ", 436, 10, 39.72, 0, 39.72],
  [2024, "NC", 96, 27, 2138.07, 0.13, 2138.2],
];
const HAZARD_HAND_READ = [
  // year, code, hazard, fatalities (by-state-and-location table)
  [1997, "PA", "heat", 36],
  [1997, "IL", "heat", 26],
  [2024, "AZ", "heat", 426],
  [2024, "NV", "heat", 61],
  [2006, "OK", "lightning", 0],
];

test("published state values match figures read off the PDFs by hand", () => {
  for (const [year, code, ...want] of STATE_HAND_READ) {
    const r = states.find((s) => Number(s.year) === year && s.state_code === code);
    assert.deepEqual([r.fatalities, r.injuries, r.property_damage_musd, r.crop_damage_musd, r.total_damage_musd].map(Number), want, `${year} ${code}`);
  }
  for (const [year, code, hazard, want] of HAZARD_HAND_READ) {
    const r = stateHazard.find((s) => Number(s.year) === year && s.state_code === code && s.hazard === hazard);
    assert.equal(Number(r.fatalities), want, `${year} ${code} ${hazard}`);
  }
});

test("state heat deaths sum to the national heat row in every year", () => {
  for (const year of YEARS) {
    const s = stateHazard.filter((r) => Number(r.year) === year && r.hazard === "heat").reduce((a, r) => a + Number(r.fatalities), 0);
    const n = hazards.find((h) => Number(h.year) === year && h.hazard_id === "heat");
    assert.equal(s, Number(n.fatalities), `${year}`);
  }
});

test("state totals sum to the national total except in the documented years 2002-2006", () => {
  for (const year of YEARS) {
    const s = states.filter((r) => Number(r.year) === year).reduce((a, r) => a + Number(r.fatalities), 0);
    const n = hazards.filter((h) => Number(h.year) === year).reduce((a, h) => a + Number(h.fatalities), 0);
    if (year >= 2003 && year <= 2006) assert.ok(s < n, `${year}`);
    else assert.equal(s, n, `${year}`);
  }
});

test("keys are unique and counts are whole and non-negative", () => {
  const k1 = states.map((r) => `${r.year}|${r.state_code}`);
  const k2 = stateHazard.map((r) => `${r.year}|${r.state_code}|${r.hazard}`);
  assert.equal(new Set(k1).size, k1.length);
  assert.equal(new Set(k2).size, k2.length);
  for (const r of [...hazards, ...states, ...stateHazard]) assert.match(r.fatalities, /^\d+$/);
});

test("cold 1997 is the only report-year missing from the by-hazard table", () => {
  const present = new Set(stateHazard.map((r) => `${r.hazard}|${r.year}`));
  assert.equal(present.size, YEARS.length * 8 - 1);
  assert.ok(!present.has("cold|1997"));
});
