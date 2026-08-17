# Standalone Rentals Prototype — `rentals/`

This is a **separate, self-contained Expo app** at the repo root (app name "PropertyServices", `com.propertyservices.app`), independent of `customerapp` and `workerapp`. Expo SDK 56, Expo Router (file-based), NativeWind.

## What it actually is

Confirmed by inspection (`app/_layout.jsx`, `app/(tabs)/_layout.jsx`, and a grep across the whole folder):

- **Zero backend integration.** No `fetch`, `axios`, `supabase`, or API-URL references anywhere in the app.
- All property/listing data comes from a static `data/mockData.js`.
- The tab bar is literally commented out in `app/(tabs)/_layout.jsx` (a `<Slot/>` placeholder stands in for it) — this app is not in a runnable, polished state as a product.

This reads as a **UI/UX design reference** — likely the original mockup for what became the rentals feature inside `customerapp`, built and then set aside once that port happened.

## Relationship to `customerapp/src/screens/rentals/`

The real, shipped rentals feature lives inside the customer app, not here (see [CUSTOMER-APP.md](CUSTOMER-APP.md)). The evidence connecting the two:

- Component names match closely (`Header`, `PropertyCard`, `PropertyCarousel`, `AmenityItem`, `Badge`, `FilterChip`, `OwnerCard`, `PrimaryButton`, `PromoBanner`, `SearchBar` — nearly 1:1 between `rentals/components/` and `customerapp/src/screens/rentals/components/`).
- `customerapp`'s rentals screens are the **only** screens in that app still written as `.jsx` rather than `.tsx`, and are the only feature group with their own nested `components/`/`data/`/`utils/` subfolders — a structural fingerprint consistent with a lift-and-shift from this prototype.
- The port re-wired real data: `customerapp`'s rentals screens read from the shared Zustand store and hit the live `/api/properties` and `/api/chat/property/*` endpoints (with an AsyncStorage offline cache), whereas this standalone app never got that treatment.

## Recommendation

Don't build new rentals features here — `customerapp` is the live surface. Options for this folder going forward:

1. **Archive it** (move under a `_reference/` or `design-prototypes/` folder, or drop it from active CI/build tooling) if it's no longer needed as a design reference.
2. **Keep it as a living style/UX sandbox** for rentals-specific design iteration before porting changes into `customerapp`, if that workflow is still useful to the team.
3. **Delete it** if the design work is fully captured elsewhere (Figma, etc.) and it's just historical residue.

This is a product/process call, not a technical one — flagging it here so it's a deliberate decision rather than something that lingers by default. See [ROADMAP.md](ROADMAP.md).
