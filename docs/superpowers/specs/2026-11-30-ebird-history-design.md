# eBird history: life list, automatic lifers, search boost

## Why
BirdTally knows only what was recorded in it. Your eBird history knows every species you have reported. With it the
app can mark lifers by itself, rank birds you know first in search (common birds such as European Starling or House
Sparrow are lost among dozens of rare relatives), and show which notebook birds never reached eBird.

Non-goals: sending anything to eBird; reading the history through the API (no endpoint for it); photo import.
Anti-goals: the file leaving the device; a damaged file half-imported.

## Approaches
- **Chosen: import eBird's "Download My Data" CSV on the device.** No key, no network, works offline afterwards.
- Read checklists one by one with the user's API key: slow, eBird asks not to bulk-download, and needs a key.
- Type a life list by hand: no file needed, but nobody will type hundreds of species.

## Getting the file
My eBird → Download My Data. eBird emails a link to a zip with `MyEBirdData.csv`. On iPhone, tap the zip in Files
to unzip it. Do not open the CSV in Excel or Numbers first: they rewrite the dates. BirdTally reads the CSV only
(no zip support, so no new dependency).

## Import
- Setup → **eBird history**: the steps above, **Import MyEBirdData.csv**, and a status line: imported date,
  observations, species, unmatched names, **Remove**.
- Columns are found by header name, not position. Required: `Submission ID`, `Common Name`, `Scientific Name`,
  `Date`. Used when present: `Time`, `Count`, `Location`, `Latitude`, `Longitude`. A missing required column refuses
  the file and names it.
- Dates must be `YYYY-MM-DD`. Any other date refuses the whole file: "This file's dates were changed, perhaps by
  opening it in a spreadsheet. Download it again from eBird and import it without opening it."
- Size cap 100 MB. The whole file is checked before anything is stored; one transaction replaces the previous
  history. A failed import keeps the old one.
- Species are matched by scientific name, then common name, against the downloaded taxonomy. Unmatched names
  (taxonomy changes, or no taxonomy yet) are counted and listed under the status line.
- Stored in a new table `history` (rows: species code, submission ID, date, time, location, lat, lng, count) plus a
  status row. **Not** in backup or trip files: it is eBird's data and can be downloaded again. File format unchanged.

## Life list
- Species-level only: species, and ISSFs and forms counted as their species (`reportAs ?? code`, as the regional
  rules already do). Spuhs, slashes, hybrids and domestic types do not count, as on eBird.
- Life list = history ∪ identified live notebook entries.

## Uses
- **Automatic ★:** when an entry gets a species (add or identify) and a history has been imported, the lifer tag is
  added if the species is on neither the history nor an earlier live entry. Untapping removes it; it is not re-added.
  Without a history nothing is automatic (everything would look like a lifer).
- **Search:** life-list species score +6 (recent +10 and regional +8 unchanged).
- **Notebook → Life list:** species, first date and place, number of checklists; searchable.
- **Notebook → Not on eBird:** identified live entries whose checklist has no S-number and whose species has no
  history row on the same local date. A hint explains the same-date rule.

## Tests
- Parser: header order shuffled; missing required column named; Excel-style `11/26/2026` refuses the file; quoted
  fields with commas; empty Count; unmatched names counted.
- Import: replaces in one transaction; failure keeps the old history; over-size refused before reading.
- Life list rules: ISSF rolls up, spuh excluded, union with notebook.
- Auto ★: added for a new species, not for a second entry, not without history, not re-added after untap.
- Not on eBird: S-number excludes; same-date history row excludes; different date stays.
- Search: life-list boost puts House Sparrow first for "sparrow" when it is on the list.

## Verified against a real file (2026-12-02)
23 columns, comma-separated, quoted fields, no BOM, dates `YYYY-MM-DD`, time `09:30 AM` (12-hour, sometimes empty), Count
`X` for present. All 273 rows matched the current taxonomy, domestic types and `sp.` rows included.

## Built differently from the above
- Rows keep only code, submission ID, date and location. Time, count and coordinates are not stored: nothing uses them.
- With no species list downloaded the import is refused, instead of storing everything as unmatched.
- The status row lives in the settings row (`Settings.history`), which backups do not include.
