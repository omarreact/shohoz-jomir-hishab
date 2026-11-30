# Settlement portal public-source inventory
Audit date: 2026-11-30. Scope: publicly visible service pages; no authenticated, payment-restricted, or personal-identifier collection.
## Source registry
| URL | Observed content | Evidence status |
|---|---|---|
| https://settlement.gov.bd/ | Draft survey notice, 18 zone labels, four service entry points | Public page observed |
| https://settlement.gov.bd/Map/MapSearch | Division, district, survey, upazila/thana, mouza, sheet, dag; plot details and linked khatian table | Public page/form observed; actual rows not retrieved |
| https://settlement.gov.bd/Khatian/Search | Location hierarchy and current/previous khatian/dag and CS dag lookup; result table has khatian, stage, sheet, dag and owner | Public page/form observed; no returned record data |
| https://settlement.gov.bd/Home/Mouza | Zone/district/upazila selection; mouza, case start/end, extension | Public page/form observed; actual rows not retrieved |
| https://settlement.gov.bd/Home/Offices | 18 zonal-office labels | Public page observed |
| https://settlement.gov.bd/Home/Contact | Official support and paid-copy issue process | Public page observed |
| https://map.settlement.gov.bd/ | Official map search/purchase, CS/SA/RS/BRS/BDS mentioned; portal advertises 239.9K+ digitized maps, 63 districts | Separate purchase portal, self-reported metrics, no maps acquired |
| https://settlement.gov.bd/Khatian/KhatianRecord | Linked from homepage | Fetch returned 404 |
| https://settlement.gov.bd/Khatian/Instruction | Linked from homepage | Fetch returned 404 |
| https://settlement.gov.bd/home/mapSearch | Linked from homepage | Fetch returned 404 |
## Observed zones (18)
ঢাকা, খুলনা, চট্টগ্রাম, রাজশাহী, সিলেট, বরিশাল, রংপুর, ময়মনসিংহ, কুমিল্লা, দিনাজপুর, যশোর, নোয়াখালী, বগুড়া, ফরিদপুর, জামালপুর, পাবনা, পটুয়াখালী, টাঙ্গাইল.
Dhaka navigation lists মানিকগঞ্জ, ঢাকা জেলা, গাজীপুর, নরসিংদী, নারায়নগঞ্জ, মুন্সিগঞ্জ. This is displayed navigation, not an independently verified national hierarchy.
## Imagery leads (not verified)
- User-reported endpoint: https://tiles.settlement.gov.bd/Orthophoto/{z}/{x}/{y}
- User-reported attribution Purbachal_Tiles_New, Patira 2003 Satellite and Nabiganj Orthophoto.
- User screenshot displays map zoom 22; native maximum zoom, layer identity and projection remain unverified.
- A sampled tile URL could not be opened; direct HTTP requests for the map and tile host failed DNS in the execution environment. robots.txt could not be retrieved via the browsing tool.
- No tiles, source JS, official Patira polygon, actual khatian rows, or full mouza dataset acquired.
## LandBD integration priorities
1. Verify published read-only source configuration and permission; preserve source attribution, survey stage, capture timestamp, and status.
2. Obtain official Patira mouza boundary and distinguish RS/MS/BDS data with authoritative location and survey identifiers; never infer official IDs from similarly named mouzas.
3. Verify imagery layer identity, CRS, scheme, tile dimensions, native max zoom and coverage. Export only permitted imagery and disclose missing tiles. Use offline processing for large mosaics.
4. Build source-specific hierarchy and user-initiated record lookup only after documented endpoint and access conditions are verified. Do not collect bulk personal identifiers or bypass payment, authentication, or access restrictions.
5. Keep Settlement draft records distinct from final records, which the portal directs users to land.gov.bd to obtain. Do not silently merge draft and final ownership or parcel records.
