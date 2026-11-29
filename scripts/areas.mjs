// Area codes in the NWS state tables, with the name NWS prints (from 2007; earlier tables
// print the code only) and a type. Marine and lake codes are NWS marine forecast areas, not
// states: deaths there (e.g. drownings in rip currents or on lakes) are not counted in any state.

const STATES = {
  AK: "Alaska", AL: "Alabama", AR: "Arkansas", AZ: "Arizona", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", IA: "Iowa", ID: "Idaho", IL: "Illinois", IN: "Indiana",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", MA: "Massachusetts", MD: "Maryland", ME: "Maine", MI: "Michigan",
  MN: "Minnesota", MO: "Missouri", MS: "Mississippi", MT: "Montana", NC: "North Carolina", ND: "North Dakota",
  NE: "Nebraska", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NV: "Nevada", NY: "New York", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VA: "Virginia", VT: "Vermont", WA: "Washington", WI: "Wisconsin",
  WV: "West Virginia", WY: "Wyoming",
};
const OTHER = {
  DC: ["District of Columbia", "district"],
  AS: ["American Samoa", "territory"], GU: ["Guam", "territory"], PR: ["Puerto Rico", "territory"], VI: ["Virgin Islands", "territory"],
  AM: ["Atlantic South", "marine"], AN: ["Atlantic North", "marine"], GM: ["Gulf of Mexico", "marine"],
  LC: ["Lake St.Clair", "marine"], LE: ["Lake Erie", "marine"], LH: ["Lake Huron", "marine"], LM: ["Lake Michigan", "marine"],
  LO: ["Lake Ontario", "marine"], LS: ["Lake Superior", "marine"], SL: ["St.Lawrence River", "marine"],
  PH: ["Hawaii Waters", "marine"], PK: ["Gulf of Alaska", "marine"], PM: ["Guam & Islands", "marine"], PZ: ["East Pacific", "marine"],
};

export const AREAS = Object.fromEntries([
  ...Object.entries(STATES).map(([c, n]) => [c, { name: n, source_name: n, type: "state" }]),
  ...Object.entries(OTHER).map(([c, [n, t]]) => [c, { name: n, source_name: n, type: t }]),
]);

// Which rows of the national table each per-hazard report covers, for reconciliation.
export const HAZARD_MAP = {
  cold: ["cold"],
  flood: ["flash-flood", "river-flood", "small-stream-urban-flood"],
  heat: ["heat"],
  lightning: ["lightning"],
  tornado: ["tornado"],
  "tropical-cyclone": ["tropical-storm-hurricane"],
  wind: ["thunderstorm-wind", "high-wind"],
  winter: ["winter-storm", "ice"],
};
