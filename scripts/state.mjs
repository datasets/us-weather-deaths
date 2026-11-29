// State tables: the NWS "Summary of Hazardous Weather Fatalities, Injuries, and Damage Costs
// by State" (stateYY.pdf) and the "fatalities by state and location" tables in the per-hazard
// reports (heatYY.pdf, tornadoYY.pdf, ...). Both are read from pdfjs text runs grouped into
// rows by baseline (pageRows in national.mjs), one cell per run.

import { cellNumber } from "./national.mjs";

const TOTAL = /^totals?$/i;
const CODE = /^[A-Z]{2}$/;

/** "AK (Alaska)" or "AK" → { code, name }; anything else → null. */
export function stateLabel(text) {
  // A long name can wrap ("DC (District of" / "Columbia)"); the code is what counts.
  const m = text.trim().match(/^([A-Z]{2})(?:\s*\(([^)]*)\)?)?$/);
  return m ? { code: m[1], name: m[2] ? m[2].trim() : "" } : null;
}

/** Split a row of text runs into its label (leading non-figures) and figures. */
function split(row) {
  const texts = row.map((i) => i.text.trim()).filter(Boolean);
  const figs = [];
  const label = [];
  for (const t of texts) {
    const v = cellNumber(t);
    if (v === undefined) {
      if (figs.length) return null; // text after a figure: not a table row
      label.push(t);
    } else figs.push(v);
  }
  return { label: label.join(" ").replace(/\s+/g, " "), figs };
}

/**
 * The state summary table: one row per state or marine/lake zone, five figures each
 * (fatalities, injuries, property, crop, total damage in $ millions), then the total row.
 */
export function parseStateSummary(rows, document) {
  // Some years' stateYY.pdf is the whole annual report, with the state table on a later page.
  const titleAt = rows.findIndex((r) => /damage\s+costs\s+(listed\s+)?by\s+state/i.test(r.map((i) => i.text).join(" ")));
  if (titleAt < 0) throw new Error(`${document}: no "... Damage Costs by State" title`);
  const out = [];
  let total = null;
  for (const row of rows.slice(titleAt + 1)) {
    const s = split(row);
    if (!s || s.figs.length === 0) continue;
    if (TOTAL.test(s.label)) {
      if (s.figs.length !== 5) throw new Error(`${document}: total row has ${s.figs.length} figures`);
      total = s.figs;
      break;
    }
    const st = stateLabel(s.label);
    if (!st) throw new Error(`${document}: unrecognised row ${JSON.stringify(s.label)} ${s.figs.join(" ")}`);
    if (s.figs.length !== 5) throw new Error(`${document}: ${st.code} has ${s.figs.length} figures, expected 5`);
    const [fatalities, injuries, property, crop, dmg] = s.figs;
    if (!Number.isInteger(fatalities) || !Number.isInteger(injuries)) throw new Error(`${document}: ${st.code} non-integer count`);
    if (Math.abs(property + crop - dmg) > 0.105) throw new Error(`${document}: ${st.code} property + crop != total damage`);
    out.push({ code: st.code, name: st.name, fatalities, injuries, property_damage_musd: property, crop_damage_musd: crop, total_damage_musd: dmg });
  }
  if (!total) throw new Error(`${document}: no total row`);
  const codes = new Set(out.map((r) => r.code));
  if (codes.size !== out.length) throw new Error(`${document}: a state appears twice`);
  return { rows: out, total };
}

/**
 * A per-hazard report's "<YEAR> <HAZARD> FATALITIES BY STATE AND LOCATION" table: a header
 * row (STATE, location codes, TOTAL), one row per state with a count per location and the
 * row total last, then the total row. Returns { state → fatalities } and the table's own total.
 * The locations must add up to each row's total, and the rows to the total row.
 */
export function parseHazardByState(rows, document, errata = {}) {
  const titleAt = rows.findIndex((r) => /fatalities\s+by\s+state\s+and\s+location/i.test(r.map((i) => i.text).join(" ")));
  if (titleAt < 0) return null;
  let headerAt = -1;
  for (let i = titleAt + 1; i < Math.min(rows.length, titleAt + 5); i++) {
    // Some years split header words across text runs ("TOTA" "L"), so read the header as
    // one string: STATE, then two-letter location codes, then TOTAL.
    const compact = rows[i].map((x) => x.text).join("").replace(/\s+/g, "").toUpperCase();
    if (/^STATE([A-Z]{2})+TOTAL$/.test(compact)) { headerAt = i; break; }
  }
  if (headerAt < 0) throw new Error(`${document}: no STATE ... TOTAL header after the by-state-and-location title`);
  const compact = rows[headerAt].map((x) => x.text).join("").replace(/\s+/g, "").toUpperCase();
  const locations = compact.slice(5, -5).match(/[A-Z]{2}/g);
  const nLoc = locations.length;
  const byState = new Map();
  for (const row of rows.slice(headerAt + 1)) {
    const s = split(row);
    if (s && s.figs.length === 0 && TOTAL.test(s.label)) {
      // A year with no deaths prints a total row with no figures (hurricane10.pdf).
      if (byState.size) throw new Error(`${document}: figure-less total row after state rows`);
      return { byState, total: 0, locations };
    }
    if (s && s.figs.length === 0 && /^[A-Za-z .&]+\)$/.test(s.label)) continue; // wrapped state name
    if (!s || s.figs.length === 0) {
      if (s && s.label === "") continue;
      throw new Error(`${document}: unexpected row in the by-state table: ${row.map((i) => i.text).join(" ")}`);
    }
    if (s.figs.length !== nLoc + 1) throw new Error(`${document}: row ${s.label} has ${s.figs.length} figures, expected ${nLoc + 1}`);
    const locSum = s.figs.slice(0, -1).reduce((a, b) => a + b, 0);
    const rowTotal = s.figs.at(-1);
    if (locSum !== rowTotal) throw new Error(`${document}: row ${s.label} locations sum to ${locSum}, total says ${rowTotal}`);
    if (TOTAL.test(s.label)) {
      const summed = [...byState.values()].reduce((a, b) => a + b, 0);
      if (summed !== rowTotal && errata.states_sum !== summed) throw new Error(`${document}: states sum to ${summed}, total row says ${rowTotal}`);
      return { byState, total: rowTotal, locations };
    }
    // A year with no deaths prints one unlabelled row of zeros (hurricane00.pdf).
    if (s.label === "" && rowTotal === 0) continue;
    const st = stateLabel(s.label);
    if (!st) throw new Error(`${document}: unrecognised state ${JSON.stringify(s.label)}`);
    if (byState.has(st.code)) throw new Error(`${document}: ${st.code} appears twice`);
    byState.set(st.code, rowTotal);
  }
  throw new Error(`${document}: by-state table has no total row`);
}

export { CODE };
