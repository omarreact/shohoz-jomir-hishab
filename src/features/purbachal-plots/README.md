# পূর্বাচল প্লট অনুসন্ধান (`/purbachal-plots`)

Looks up any plot in RAJUK's "RS Plot Schedule of Purbachol New Town" (up to the
4th modification, PDF dated 10 April 2025; 28 sectors, 24,737 plots) by
sector/road/plot, name, RS dag or deed number.

- **Data:** `public/data/purbachal-plots/v1`. `index.json` (sector to roads),
  `sector-N.json` (loaded per sector) and `all.json` (loaded on the first name,
  dag or deed search). Row shape: `RawPlotRow` in `lib/types.ts`. It is a static
  public reference, like `porcha.json`, and holds no LandBD user data.
- **Updating:** publish a new schedule as `v2` and change `BASE` in `lib/data.ts`.
- **Name matching:** `lib/name-match.ts`. As-printed hits rank above
  similar-sounding ones, which the page labels "কাছাকাছি বানান".
- **Invariant:** the schedule is a snapshot, not proof of ownership. Keep the
  notice and the EPMS link next to every result.
- **Access:** the page is in `/admin/page-access`, but the files in `public/` stay
  readable if the page is restricted there.
- About 185 entries printed in Bangla were transcribed from the page image.
