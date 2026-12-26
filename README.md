Heat killed about 5,400 people in the US from 1997 to 2025 by the National Weather Service's count, more than twice as many as tornadoes, and the true toll is higher. Deaths, injuries and damage from each kind of weather nationally, and totals and deaths by main hazard for every state, every year since 1997.

## Coverage and sources

How many people weather kills in the United States, what kills them and where, year by year from 1997 to 2025, as counted by the National Weather Service (NWS). Three tables: deaths, injuries and damage nationally for each of 26-27 event types; the same totals for each state, territory and marine area; and deaths by state for eight hazard groups (heat, cold, flood, lightning, tornado, tropical cyclone, wind, winter). Over the 29 years NWS counts 18,867 weather deaths. The figures are NWS's own attributions from Storm Data, not death-certificate counts, and 2025 is preliminary.

## What stands out

Heat has the largest cumulative fatality count among NWS event types in 1997-2025: 5,366 of 18,867 deaths, followed by tornadoes (2,167) and flash floods (2,015). Arizona accounts for 1,990 recorded heat deaths, including 1,905 during 2019-2025. Its sharp increase in 2019 suggests a reporting change, so comparisons across that break need caution; the archived reports do not establish its cause. These are NWS Storm Data counts, which undercount heat deaths compared with CDC death certificates. 2025 is preliminary.

## Stories from this data

- [From 1999 to 2024, nearly twice as many US death certificates listed cold as heat](https://datahub.io/blog/heat-deaths): The weather service ranks heat as the deadliest weather hazard. US death certificates for 1999–2024 list cold in 45,301 deaths and heat in 23,951. The gap has narrowed: in 2023 heat reached 95% of cold.

## Data

`data/national-by-hazard.csv`: one row per year and event type, 759 rows. `year`, `hazard_category` (NWS's heading: Convection, Extreme Temperatures, Flood, Marine, Tropical Cyclones, Winter, Other), `hazard` (the label NWS prints that year), `hazard_id`, `fatalities`, `injuries`, `property_damage_musd`, `crop_damage_musd`, `total_damage_musd`, `source_document`. Read from NWS's annual *Summary of U.S. Natural Hazard Statistics*. The rows of each year sum exactly to the total row NWS prints for deaths and injuries (the total rows themselves are not repeated here).

`data/state-totals.csv`: one row per year and state, territory or marine area, all hazards together, 1,815 rows. `year`, `state_code`, `state`, `area_type` (`state`, `district`, `territory`, `marine`), `fatalities`, `injuries`, the three damage columns, `source_document`. Read from NWS's *Summary of Hazardous Weather Fatalities, Injuries, and Damage Costs by State*. From 2007 the table also lists NWS marine areas (coastal waters, the Great Lakes, the St Lawrence; 150 deaths in all); 1997-2006 list only states, DC and territories.

`data/state-fatalities-by-hazard.csv`: one row per year, area and hazard group, 14,468 rows, zeros included. `year`, `state_code`, `state`, `area_type`, `hazard`, `fatalities`, `source_document`. Read from the "fatalities by state and location" table in each of NWS's eight per-hazard reports. Each report covers these rows of the national table:

| `hazard` | National event types it covers |
|---|---|
| `heat` | Heat |
| `cold` | Cold |
| `flood` | Flash Flood + River Flood (+ Small Stream/Urban Flood, 1997-2006) |
| `lightning` | Lightning |
| `tornado` | Tornado |
| `tropical-cyclone` | Tropical Storm / Hurricane |
| `wind` | Thunderstorm Wind + High Wind |
| `winter` | Winter Storm + Ice |

Other event types, including rip currents, avalanches, fire weather and coastal storms, are included in the national and state totals but are not covered by the eight per-hazard reports extracted here. Cold for 1997 is missing: that PDF has no text to read (it is drawn as graphics). Injuries and damage by state and hazard are not published by NWS in these reports.

## How the tables reconcile

The build reconciles fatalities across all three tables and injuries between national and state totals, stopping on differences outside the exceptions below (each was checked by hand against the PDFs). Damage is not reconciled between the national and state tables.

Summing `total_damage_musd` in each CSV, state totals are below national totals by $57.6 million in 2003, $49.6 million in 2004, $9.9 million in 2005 and $2.0 million in 2006. These differences are preserved from the source tables. Other years have differences of at most $0.5 million.

- **State totals against national totals:** equal in every year for deaths and injuries, except 2002 (injuries 3,089 against 3,090), 2003 (deaths 432 against 438; injuries 2,916 against 2,924), 2004 (363 against 369; 2,404 against 2,428), 2005 (1,450 against 1,451; 1,832 against 1,834) and 2006 (565 against 567; 3,485 against 3,492). In 2002-2006 the state table has no American Samoa row, and the hazard reports put 4 deaths in American Samoa and 2 in the Atlantic South marine area in 2003, and 1 in American Samoa in 2006, that the state table does not have.
- **Hazard reports against the national table:** 223 of the 231 report-years match the national rows they cover exactly, including every heat year. The other eight are lightning 2006 (the misprint below) and: wind 2005 (22 against 23), 2006 (39 against 40) and 2021 (56 against 57); tornado 2006 (66 against 67); flood 2017 (136 against 116; the report puts 21 flood deaths in Puerto Rico, the year of Hurricane Maria, where the state table has 5 deaths in all); tropical cyclone 2021 (3 against 12) and 2022 (96 against 116). The national *Tropical Storm / Hurricane* row counts wind deaths only (NWS files surge, rain flooding and tornadoes under those hazards); NWS does not explain how its tropical cyclone report counts.
- **A misprint in the source:** in the 2006 lightning report the state rows add to 48 (which matches the national Lightning row) but the printed total is 47; the "Outside/Open Areas" column is 1 short. The state rows are published as printed.
- **Parts against totals:** for every state and year the hazard groups add up to no more than the state's total deaths, except Puerto Rico in 2017 (22 against 5) and the three American Samoa and Atlantic South cases above.

## Caveats

- **Storm Data, not death certificates.** NWS's hazstat page says the CDC "is the official government source of cause of death in the United States, including weather-related fatalities". Storm Data records the deaths NWS forecast offices attribute to weather events; death-certificate counts of heat deaths in particular are higher. Use these figures for the NWS view of weather hazards, not as a count of all weather deaths.
- **Reporting changes inside the series.** Arizona's heat deaths jump from single figures to hundreds in 2019 (above). Arizona's 2025 figure (50 heat deaths) is preliminary and well below 2024's 426.
- **2025 is preliminary**, with the archived national summary generated on July 8, 2026, and earlier years get revised: the PDFs' "Report generated" footers show 2024 regenerated in March 2026. Re-fetching is the only way to see a revision.
- **Event vocabulary changes.** Rip Current is reported from 2002 and Small Stream/Urban Flood only to 2006; where those deaths were counted outside those years is not stated. `hazard_id` folds only two spelling changes (Tstm Wind into Thunderstorm Wind, and Tropical Storm/Hurricane spacing).
- **Damage figures are NWS estimates** in millions of nominal US dollars, not adjusted for inflation. The source prints one decimal place through 2006 and two from 2007. No row represents the full cost of a named storm.
- **Coverage:** the 50 states, DC, Puerto Rico, Guam, the US Virgin Islands and American Samoa, plus marine areas from 2007. NWS lists 1995 and 1996 too; they are not included (when the earlier version was built, 1995's PDF returned HTTP 404 and 1996's was page images with no text).

## Earlier version

This dataset was first published on DataHub as [us-natural-hazard-statistics](https://datahub.io/datapressr/us-natural-hazard-statistics) (DataPressr, October 2026), with the national table only. This version on /core is its maintained home: the national table is rebuilt by the same parser and checks, from PDFs re-fetched on 2026-11-29, and matches the earlier version row for row; the state tables are new.

## Source and licence

National Weather Service, [Weather Related Fatality and Injury Statistics](https://www.weather.gov/hazstat/), retrieved 2026-11-29: for each year 1997-2025, the *Summary of U.S. Natural Hazard Statistics* (`sumYY.pdf`), the *Summary of Hazardous Weather Fatalities, Injuries, and Damage Costs by State* (`stateYY.pdf`) and the heat, cold, flood, lightning, tornado, tropical cyclone, wind and winter reports (`heatYY.pdf` and so on), all at `https://www.weather.gov/media/hazstat/`. NWS compiles them from Storm Data; event-level records are in NOAA's [Storm Events Database](https://www.ncdc.noaa.gov/stormevents/).

Licence: public domain (US-PD). The [NWS disclaimer](https://www.weather.gov/disclaimer) says: "The information on National Weather Service (NWS) Web pages are in the public domain, unless specifically noted otherwise, and may be used without charge for any lawful purpose so long as you do not: 1) claim it is your own [...], 2) use it in a manner that implies an endorsement or affiliation with NOAA/NWS, or 3) modify its content and then present it as official government material." The figures here are extracted from NWS publications, that NWS material is not subject to copyright protection, and this compilation is not an official NWS product. Please cite: Source: National Weather Service, Storm Data / Summary of Natural Hazard Statistics.

This is a frozen snapshot taken on 2026-11-29, with NWS data to 2025. NWS publishes each year once a year; the preliminary 2026 figures are expected around mid-2027 (the archived 2025 summary was generated in July 2026). To rebuild: `node scripts/fetch.mjs` downloads the PDFs into `archive/` (house User-Agent, one request every 1.5 seconds), then `npm install && node scripts/build.mjs` builds the CSVs offline from `archive/`, checking every file's sha256, and `npm test` runs the tests.
