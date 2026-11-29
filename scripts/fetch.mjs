// Downloads the NWS hazstat source files into archive/ and records each one in
// archive/sources.json (URL, HTTP status, bytes, Last-Modified, sha256).
//
//   node scripts/fetch.mjs
//
// The only networked script. One request every 1.5 seconds, with the house
// User-Agent. NWS terms (https://www.weather.gov/disclaimer) were read first:
// NWS web content is public domain; the "appropriate use" notice asks users to
// request only the data they need and not to retry immediately on errors.

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { YEARS, HAZARD_REPORTS } from "./config.mjs";

const UA = "datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = join(ROOT, "archive");
const BASE = "https://www.weather.gov";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

const records = [];

async function get(url, path, extra = {}) {
  await sleep(1500);
  const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  const rec = { url, path: null, http_status: res.status, bytes: null, last_modified: res.headers.get("last-modified"), sha256: null, ...extra };
  if (res.status === 403) throw new Error(`${url} refused the User-Agent (HTTP 403): stop and report, no workaround`);
  if (res.ok && path) {
    const buf = Buffer.from(await res.arrayBuffer());
    mkdirSync(dirname(join(ARCHIVE, path)), { recursive: true });
    writeFileSync(join(ARCHIVE, path), buf);
    Object.assign(rec, { path, bytes: buf.length, sha256: sha256(buf) });
  } else {
    await res.arrayBuffer().catch(() => {});
  }
  records.push(rec);
  console.log(res.status, url);
  return rec;
}

// 1. Terms and hub page (the hub page's <select> menus list the PDFs).
await get(`${BASE}/disclaimer`, "disclaimer.html", { role: "terms" });
await get(`${BASE}/hazstat/`, "hazstat.html", { role: "hub" });
await get(`${BASE}/robots.txt`, null, { role: "probe" });

const { readFileSync } = await import("node:fs");
const hub = readFileSync(join(ARCHIVE, "hazstat.html"), "utf8");
const menu = new Map(); // "<report>|<year>" -> path in menu
for (const m of hub.matchAll(/<option value="(\/media\/hazstat\/([a-z]+)(\d\d)\.pdf)">\s*(\d{4})/g)) {
  menu.set(`${m[2]}|${m[4]}`, m[1]);
}

const yy = (y) => String(y).slice(2);
const jobs = [];
for (const y of YEARS) {
  jobs.push({ report: "sum", year: y, dir: "summaries" });
  jobs.push({ report: "state", year: y, dir: "state" });
  for (const h of HAZARD_REPORTS) jobs.push({ report: h.file(y), year: y, dir: "hazards", hazard: h.id });
}

for (const j of jobs) {
  const expected = `/media/hazstat/${j.report}${yy(j.year)}.pdf`;
  const listed = menu.get(`${j.report}|${j.year}`) ?? null;
  const note = listed === null ? "not in the hub page's menu" : listed !== expected ? `hub menu links ${listed} for ${j.year}; fetched ${expected}` : null;
  await get(BASE + expected, `${j.dir}/${j.report}${yy(j.year)}.pdf`, { role: j.dir, year: j.year, hazard: j.hazard ?? null, menu_link: listed, note });
}

writeFileSync(join(ARCHIVE, "sources.json"), JSON.stringify({ user_agent: UA, retrieved: new Date().toISOString().slice(0, 10), files: records }, null, 2) + "\n");
const bad = records.filter((r) => r.role !== "probe" && r.http_status !== 200);
console.log(`${records.length} requests, ${bad.length} not 200`);
for (const b of bad) console.log("  ", b.http_status, b.url);
