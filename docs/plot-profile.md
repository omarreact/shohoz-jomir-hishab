# জমির প্রোফাইল (`/plot-profile`) — DLRMS × RAJUK join

## What it does
One page that shows, for a single dag (plot):
- **DLRMS** (public khatian data): khatian no., owners, হিস্যা, dag land class (শ্রেণি), dag/khatian area.
- **RAJUK** (masterplan.rajuk.gov.bd ArcGIS): the plot polygon highlighted on the map, plot no., map area.
- A match chip: **মিলেছে / আংশিক / পাওয়া যায়নি** per side and overall.

Deep link (also encoded in the PDF QR code):
`/plot-profile?division=30&district=67&upazila=04&survey=2&mouza=<DLRMS mouza ID>&dag=450`

## Real endpoints used (no new API routes)
| Side | Endpoint | Notes |
|---|---|---|
| DLRMS | `GET /api/land-records/{divisions,districts,upazilas,surveys,mouzas}` | selector cascade |
| DLRMS | `GET /api/land-records/khatians?surveyKey&jlNumberId&dagNumber` | DLRMS' own dag filter |
| DLRMS | `GET /api/land-records/full-khatian/{survey}/{id}?dagNumber…` | owners, shares, dag rows (max 4 khatians) |
| RAJUK | `GET /api/rajuk/query?action=plots&plot_no&jl&kind=all` | RS layer `FeatureServer/0` + MS layer `FeatureServer/5` |

## Join (src/features/plot-profile/lib/plot-join.ts, unit-tested)
There is **no shared ID** between DLRMS and RAJUK. The key is **mouza + JL + dag**:
1. Digits: Bangla/Arabic-Indic → ASCII, NFC, all whitespace collapsed.
2. JL: digits only, leading zeros dropped (`০২৮৫`, `JL 285`, `285` → `285`).
3. Dag: survey prefix (`RS-`, `MS-`…) and padding dropped; sub-plots (`450/1`) kept distinct.
4. Mouza: DLRMS is Bangla (`সম্ভুপুরা`), RAJUK is English inside `address_search`
   (`450, Shambhupura -JL 285, Sonargaon Upazila`). Both are romanized and reduced to a
   consonant skeleton (`smbpr`) so the spellings meet.
5. Status: **মিলেছে** = exactly one RAJUK plot with dag + JL + mouza agreeing on a layer that
   fits the DLRMS survey (RS→RS; BRS/BDS/BS→MS or RS). **আংশিক** = dag + JL agree but mouza
   not confirmed, a survey-layer mismatch, or a tie. **পাওয়া যায়নি** = no plot with that dag in that JL.
   DLRMS side is মিলেছে when the dag row is present in the full khatian.

## Limitations (real, by design of the sources)
- RAJUK has **no mouza+JL+dag index**: the server filters `plot_no` exactly and JL with
  `address_search LIKE`; the mouza check happens client-side. Coverage is only the RAJUK/DAP
  area (Dhaka and surroundings); elsewhere the map side is "পাওয়া যায়নি".
- RAJUK has only RS and MS (city survey) plots. CS/SA/PETY/DIARA dags cannot have geometry.
- Mouza-name matching is phonetic; unusual spellings can drop a true match to **আংশিক**
  (never to a false **মিলেছে**, because JL + dag must still agree exactly).
- DLRMS public data often omits shares, land class and dag areas; those show "—" with a note.
- RAJUK map area comes from `Shape__Area` (GIS) and is **not** the legal khatian area.
