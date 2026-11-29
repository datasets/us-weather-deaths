# Fact check: us-weather-deaths

Claim (README "What stands out"): Heat has the largest cumulative fatality count among NWS event types in 1997-2025: 5,366 of 18,867 deaths, followed by tornadoes (2,167) and flash floods (2,015). Arizona accounts for 1,990 recorded heat deaths (Nevada 540, Texas 443), including 1,905 during 2019-2025, with a suspected reporting change in 2019 (not established by the archive): at most 9 a year in 2006-2018 (51 in 2005), 143 in 2019, 448 in 2023. Scoped as Storm Data counts, which undercount heat deaths compared with CDC death certificates.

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

Second command (flood totals, event-type counts, damage gaps between national and state totals; same directory):

```sh
node -e 'const fs=require("fs");const rd=f=>{const [h,...l]=fs.readFileSync(f,"utf8").trim().split("\n");const c=h.split(",");return l.map(x=>Object.fromEntries(x.split(",").map((v,i)=>[c[i],v])))};const N=rd("data/national-by-hazard.csv"),S=rd("data/state-totals.csv"),H=rd("data/state-fatalities-by-hazard.csv");const f=id=>N.filter(r=>r.hazard_id==id).reduce((a,r)=>a+ +r.fatalities,0);const gap={};for(let y=1997;y<=2025;y++){const n=N.filter(r=>+r.year==y).reduce((a,r)=>a+ +r.total_damage_musd,0),s=S.filter(r=>+r.year==y).reduce((a,r)=>a+ +r.total_damage_musd,0);gap[y]=+(n-s).toFixed(2)}const per={};for(const r of N){(per[r.year]??=new Set).add(r.hazard)}console.log({flash:f("flash-flood"),river:f("river-flood"),small:N.filter(r=>/small/i.test(r.hazard_id)).reduce((a,r)=>a+ +r.fatalities,0),stateFlood:H.filter(r=>r.hazard=="flood").reduce((a,r)=>a+ +r.fatalities,0),literalLabels:new Set(N.map(r=>r.hazard)).size,hazardIds:new Set(N.map(r=>r.hazard_id)).size,typesPerYearMinMax:[Math.min(...Object.values(per).map(s=>s.size)),Math.max(...Object.values(per).map(s=>s.size))],damageGapNationalMinusState:gap})'
```

Output (damage gaps are national minus state totals, $ million; abridged to 1997-2006 and the largest later gap, 0.06 in 2016):

```
flash 2015, river 636, small 22 (= 2,673), stateFlood 2693
literalLabels 29, hazardIds 27, types per year 26-27
damage gap: 1997 -0.2, 1998 0, 1999 -0.4, 2000 0, 2001 0.3, 2002 -0.5, 2003 57.6, 2004 49.6, 2005 9.9, 2006 2.0
```

Checks worth making:

- "Deadliest hazard" is by NWS event type (`hazard_id`). Grouping the national event types as the per-hazard reports do, flood totals 2,673 deaths (2,015 flash flood + 636 river flood + 22 small stream/urban flood), still below heat. The state flood reports total 2,693; their additional 20 deaths arise from the documented 2017 discrepancy (see the second command below). Each year's national rows sum to the total NWS prints (build check; e.g. 1997: 600, 2024: 1,084).
- State heat deaths (`state-fatalities-by-hazard.csv`, `hazard=heat`) sum to the national Heat row in every year (test "state heat deaths sum to the national heat row"), so the 1,990 for Arizona is consistent with the 5,366.
- By hand in the PDFs: `archive/hazards/heat24.pdf` (AZ 426, NV 61, total 529), `archive/hazards/heat23.pdf` (AZ 448), `archive/hazards/heat19.pdf` (AZ 143), `archive/summaries/sum24.pdf` (Heat 529).
- CDC quote: `archive/hazstat.html` contains "is the official government source of cause of death in the United States, including weather-related fatalities". CDC/NCHS reports 2,391 heat-related deaths for 2024 from mortality records, compared with 529 in the archived NWS summary. This supports the undercount caveat, while the series differ in definitions and collection methods. Source: https://www.cdc.gov/mmwr/volumes/75/wr/pdfs/mm7534a3-H.pdf
- Licence quote: `archive/disclaimer.html` and https://www.weather.gov/disclaimer.
- The reconciliation lists in the README are enforced by `scripts/build.mjs` (STATE_VS_NATIONAL, HAZARD_VS_NATIONAL, PART_ABOVE_TOTAL): any change stops the build.
- Supporting the "reporting change" reading (not claimed as fact in the README): in the heat reports most Arizona deaths in 2019-2024 sit in location "OT" (Other): 124 of 143 in 2019, 349 of 448 in 2023; in preliminary 2025, none of Arizona's 50 are under OT.
