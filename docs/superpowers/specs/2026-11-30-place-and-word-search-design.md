# Place on every entry, and whole-word search

## Why
GPS coordinates mean nothing to a person, and the app cannot look place names up offline. A paper day list starts
with the place. Today the place exists only on a checklist, and Today lets you type it only while Birding mode is on.

Search ranks a word's start the same as the whole word, so "sparrow" lists sparrowhawks before sparrows.

Non-goals: reverse geocoding (no new network host); a list of saved places.

## Approaches
- **Chosen: a current place on the device, copied onto each new entry.** One field on the entry; the device keeps
  the current place until you change it.
- A place only on checklists (today's model): no extra field, but entries outside Birding mode have none.
- A place per entry typed every time: slows the one-tap add. Rejected.

## Design
- **Current place** (device setting, not synced): `{ name, position? }`. Typed in the place field at the top of Today,
  any time. Clearing the field clears it. `position` is the first GPS fix of an entry made with that place.
- **Entry:** `Sighting.place?: string`, copied from the current place when the entry is added. Editable in the entry
  sheet. Validate: optional string, at most 254 characters. Merges like any other field. `stripSighting` drops it.
- **Checklist name:** an entry added with a place to a checklist without a location name sets that name, in the same
  write. Confirming a suggested session takes its first entry's place. Typing in the review field still wins.
- **Still there?** When the newest entry's GPS is more than 2 km from the place's position, Today shows
  "Still at Kumarakom? Your last entry is 3.4 km away." with **Change place** (focuses the field) and **Yes**
  (moves the place's position to that entry). Same 2 km as session suggestions.
- **Shown:** after the time in Notebook rows; on the day sheet's first line (checklist names, else entry places,
  else GPS); Notebook search matches it.
- **Search:** a whole-word match scores above a match on the start of a word: "sparrow" puts House and Eurasian Tree
  Sparrow above sparrowhawks. Exact-name and code rules are unchanged.

## Tests
- New entry copies the current place; changing the place affects only later entries; cleared stub has none.
- First entry with a place names an unnamed checklist; a named one is untouched; confirmProposal uses first place.
- "Still there" text: none within 2 km or without positions; distance rounded to 0.1 km beyond.
- Search: "sparrow" ranks sparrows above sparrowhawks; "sparrowh" still finds sparrowhawks.
- Validate: accepts `place`, refuses a non-string or one over 254 characters.
