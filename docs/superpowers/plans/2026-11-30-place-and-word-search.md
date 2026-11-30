# Place and Whole-Word Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A typed place on every entry, a "still there?" check, and sparrows above sparrowhawks.

**Architecture:** Pure rules in `src/core/place.ts` and `taxonomy.ts`; the current place lives in device settings;
`addSighting` copies it and names an unnamed checklist in the same transaction.

**Spec:** `docs/superpowers/specs/2026-11-30-place-and-word-search-design.md`

## Global Constraints
- `src/core/` has no browser APIs. Place text at most 254 characters. No format version change.

## Review Focus
- A place typed with no GPS yet: no "still there" prompt until a located entry anchors it.
- Clearing the place: later entries carry none; earlier ones keep theirs.
- An entry deleted and cleared loses its place.

---

### Task 1: Whole-word search
**Files:** `src/core/taxonomy.ts`, `tests/search-fold.test.ts`.
- [ ] Test: "sparrow" ranks House Sparrow above Little Sparrowhawk; "sparrowh" finds the sparrowhawk.
- [ ] `nameScore`: all tokens equal a whole word → 74 (75 for several tokens); word prefixes stay 70/72.

### Task 2: Place model and store
**Files:** `core/types.ts` (`Sighting.place?`, `Settings.place?: { name: string; position?: GeoPoint }`),
`core/validate.ts`, `core/place.ts`, `store/sightings.ts`, `store/outings.ts`, `tests/place.test.ts`.
**Produces:** `stillThere(place, newest): { km: number } | undefined`, `setPlace(name: string)`, `confirmPlace(pos)`.
- [ ] Tests: copy on add; anchor position from first located entry; unnamed checklist gets the name, named not;
  confirmProposal uses first entry's place; validate rules; stillThere within/beyond 2 km, no positions.
- [ ] Implement; GPS fill-in anchors `settings.place.position` when missing and names match.

### Task 3: UI
**Files:** `TodayHeader.tsx`, `SightingSheet.tsx`, `Notebook.tsx`, `core/day.ts` (+ test).
- [ ] Today place field always on, bound to `setPlace`; "Still at X?" line with Change place / Yes.
- [ ] Entry sheet Place field; Notebook row shows place, search matches it; day sheet falls back to entry places.

### Task 4: Docs, full checks, commit.
