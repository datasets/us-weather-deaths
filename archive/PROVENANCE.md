# Provenance

All files retrieved on 2026-11-29 by `scripts/fetch.mjs` from https://www.weather.gov with the User-Agent `datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`, one request every 1.5 seconds. 293 requests, all HTTP 200 except the `robots.txt` probe (404; weather.gov serves none). `sources.json` lists every file with its URL, HTTP status, bytes, Last-Modified header and sha256; `scripts/build.mjs` refuses to read a file whose sha256 does not match.

Publisher: National Weather Service (NWS), NOAA, US Department of Commerce. Hub page: https://www.weather.gov/hazstat/ ("Weather Related Fatality and Injury Statistics"), archived as `hazstat.html`. Its menus list one PDF per year for each report; there is no API, feed or bulk download.

| Folder | Files | What |
|---|---|---|
| `summaries/` | `sum97.pdf` ... `sum25.pdf` (29) | Summary of U.S. Natural Hazard Statistics: national table by event type |
| `state/` | `state97.pdf` ... `state25.pdf` (29) | Summary of Hazardous Weather Fatalities, Injuries, and Damage Costs by State. Some years (e.g. 2022, 2024) serve the whole annual report under this name, with the state table on a later page |
| `hazards/` | `cold`, `flood`, `heat`, `lightning`, `tornado`, `hurricane` (`tropical25.pdf` for 2025), `wind`, `winter`, 97-25 (232) | Per-hazard reports; the build reads each one's "fatalities by state and location" table |
| | `disclaimer.html` | NWS terms of use (https://www.weather.gov/disclaimer) |
| | `hazstat.html` | Hub page |

Notes on the files:

- The hub page's Cold menu links `cold23.pdf` for 2022; `fetch.mjs` fetched `cold22.pdf`, which is the 2022 report (recorded in `sources.json`).
- `cold97.pdf` has no extractable text (the table is drawn as graphics), so cold deaths by state for 1997 are not in the data. The national Cold row for 1997 (51) is.
- `lightning06.pdf`: the state rows sum to 48; the printed total row says 47 (its "OU" column is one short). The national Lightning row for 2006 is 48.
- 2025 is labelled "Preliminary" on the hub page; `sum25.pdf` says "Report generated: 7/8/2026". 1995 and 1996 are listed by the hub page but not fetched (see README).

## Terms read before fetching

The NWS disclaimer was read before any scripted download. It says:

> The information on National Weather Service (NWS) Web pages are in the public domain, unless specifically noted otherwise, and may be used without charge for any lawful purpose so long as you do not: 1) claim it is your own (e.g., by claiming copyright for NWS information -- see below), 2) use it in a manner that implies an endorsement or affiliation with NOAA/NWS, or 3) modify its content and then present it as official government material.

> As required by 17 U.S.C. § 403, third parties producing copyrighted works consisting predominantly of the material appearing in NWS Web pages must provide notice with such work(s) identifying the NWS material incorporated and stating that such material is not subject to copyright protection.

Its "Public Notice of Appropriate Use" asks users to "Request only the data that you need" and not to retry failed requests immediately; it does not forbid scripted or bulk download. The fetch requests each PDF once, paced, and identifies itself.

## Licence

US-PD: NWS is a US federal agency (17 U.S.C. 105) and states that its web information is public domain. The README identifies the NWS material, states that it is not subject to copyright protection, and says this compilation is not an official NWS product.

## Earlier version

The national table was first built in DataPressr (`datasets/climate-and-environment/us-natural-hazard-statistics`, PDFs retrieved 2026-09-19, published at https://datahub.io/datapressr/us-natural-hazard-statistics). `scripts/national.mjs` is that build's parser with the types removed; on the PDFs re-fetched here it gives the same 759 event rows, value for value.
