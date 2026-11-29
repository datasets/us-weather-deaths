// Shared constants for fetch.mjs and build.mjs.

export const FIRST_YEAR = 1997;
export const LAST_YEAR = 2025;
export const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

// The per-hazard reports on https://www.weather.gov/hazstat/ that carry a
// "by state" table. `file` gives the PDF stem for a year (the 2025 tropical
// cyclone report is named tropical25.pdf, earlier years hurricaneYY.pdf).
export const HAZARD_REPORTS = [
  { id: "cold", file: () => "cold" },
  { id: "flood", file: () => "flood" },
  { id: "heat", file: () => "heat" },
  { id: "lightning", file: () => "lightning" },
  { id: "tornado", file: () => "tornado" },
  { id: "tropical-cyclone", file: (y) => (y >= 2025 ? "tropical" : "hurricane") },
  { id: "wind", file: () => "wind" },
  { id: "winter", file: () => "winter" },
];
