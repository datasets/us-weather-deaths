# Fact check: us-weather-deaths

Claim (README "What stands out"): Heat is the deadliest weather hazard in the NWS count: 5,366 of the 18,867 weather deaths in 1997-2025, ahead of tornadoes (2,167) and flash floods (2,015). Arizona has the most heat deaths of any state, 1,990, about twice Nevada (540) and Texas (443) together, but 1,905 of them were recorded from 2019 on: at most 9 a year in 2006-2018 (51 in 2005), 143 in 2019, 448 in 2023. Scoped as Storm Data counts, which undercount heat deaths compared with CDC death certificates.

Recompute (run in the dataset root; no field used contains a comma):

```sh
node -e 'const fs=require("fs");const rd=f=>{const [h,...l]=fs.readFileSync(f,"utf8").trim().split("\n");const c=h.split(",");return l.map(x=>Object.fromEntries(x.split(",").map((v,i)=>[c[i],v])))};const N=rd("data/national-by-hazard.csv"),H=rd("data/state-fatalities-by-hazard.csv");const tot=(a,f)=>{const m={};for(const r of a){const k=f(r);m[k]=(m[k]||0)+ +r.fatalities}return Object.entries(m).sort((a,b)=>b[1]-a[1])};const heat=H.filter(r=>r.hazard=="heat");const az=heat.filter(r=>r.state_code=="AZ");console.log({allDeaths:N.reduce((a,r)=>a+ +r.fatalities,0),topHazards:tot(N,r=>r.hazard_id).slice(0,3),topHeatStates:tot(heat,r=>r.state).slice(0,3),heatStatesSum:heat.reduce((a,r)=>a+ +r.fatalities,0),azFrom2019:az.filter(r=>+r.year>=2019).reduce((a,r)=>a+ +r.fatalities,0),azMax2006to2018:Math.max(...az.filter(r=>+r.year>=2006&&+r.year<=2018).map(r=>+r.fatalities)),az:Object.fromEntries(az.filter(r=>+r.year==2005||+r.year>=2019).map(r=>[r.year,+r.fatalities]))})'
```

Output:

```
{
  allDeaths: 18867,
  topHazards: [ [ 'heat', 5366 ], [ 'tornado', 2167 ], [ 'flash-flood', 2015 ] ],
  topHeatStates: [ [ 'Arizona', 1990 ], [ 'Nevada', 540 ], [ 'Texas', 443 ] ],
  heatStatesSum: 5366,
  azFrom2019: 1905,
  azMax2006to2018: 9,
  az: {
    '2005': 51,
    '2019': 143,
    '2020': 337,
    '2021': 234,
    '2022': 267,
    '2023': 448,
    '2024': 426,
    '2025': 50
  }
}
```

Checks worth making:

- "Deadliest hazard" is by NWS event type (`hazard_id`). Grouped the way the per-hazard reports group them, flood (flash + river + small stream/urban) is 2,693 and still below heat. Each year's national rows sum to the total NWS prints (build check; e.g. 1997: 600, 2024: 1,084).
- State heat deaths (`state-fatalities-by-hazard.csv`, `hazard=heat`) sum to the national Heat row in every year (test "state heat deaths sum to the national heat row"), so the 1,990 for Arizona is consistent with the 5,366.
- By hand in the PDFs: `archive/hazards/heat24.pdf` (AZ 426, NV 61, total 529), `archive/hazards/heat23.pdf` (AZ 448), `archive/hazards/heat19.pdf` (AZ 143), `archive/summaries/sum24.pdf` (Heat 529).
- CDC quote: `archive/hazstat.html` contains "is the official government source of cause of death in the United States, including weather-related fatalities". The undercount statement is the brief's framing and general knowledge; no CDC figure is quoted.
- Licence quote: `archive/disclaimer.html` and https://www.weather.gov/disclaimer.
- The reconciliation lists in the README are enforced by `scripts/build.mjs` (STATE_VS_NATIONAL, HAZARD_VS_NATIONAL, PART_ABOVE_TOTAL): any change stops the build.
- Supporting the "reporting change" reading (not claimed as fact in the README): in the heat reports most Arizona deaths in 2019-2024 sit in location "OT" (Other): 124 of 143 in 2019, 349 of 448 in 2023; in preliminary 2025, none of Arizona's 50 are under OT.
