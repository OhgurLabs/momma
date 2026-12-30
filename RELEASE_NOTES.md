# Release Notes — Momma’s Voice

## v1.1.0 (2026-12-30)

### What’s New
- **Core Everyday Starters on Home Page 2:** Added **`How`**, **`Are`**, **`Is`**, **`Do`**, **`We`**, **`Where`**, **`Who`**, **`Please`**, **`My`**, **`He`**, **`She`**, and **`They`** right on Page 2 of Home (preserving Page 1 muscle memory untouched).
- **Deep 4–5 Word Family & Possessive Chains:** Natural multi-step flows including:
  - `How → is → your → dad/mom/family/day → doing/feeling/today`
  - `How → are → you → doing/feeling/holding up/today`
  - `Are → my → glasses/shoes/things/pills/results/kids → here/ready/okay`
  - `You → are → going to → be → okay/better/home` (fixed statement-vs-question single-word rule collisions so `You are` never falls back to question-starter `After "are"` rules)
  - Dynamic editable `People` propagation into `How is` and `Is`.
- **Reproducible 4–5 Word Chain Audit Harness (`scripts/audit-chains.mjs`):** Verified **`1,292` English chains (`2,239` unique states)** across all 7 boards with **`0` anomalies**, plus `116/116` unit tests passing.
- **12 Offline Languages & Two-Way Translation Mode:** Added **Hmong (`Hmoob`)** and **Armenian (`Հայերեն`)** alongside English, Spanish, Mandarin Chinese, Hindi, Arabic (RTL), French, Portuguese (`pt-BR`/`pt-PT`), German, Japanese, and Korean, plus offline Display ↔ Speak Two-Way Translation Mode with 1-tap `Flip`.
- **Service Worker Cache:** Bumped to `momma-voice-v18` so installed PWAs pick up the update cleanly on reload.

### Known Issues (Tracked for v1.1.1)
English conversation chains and speech are fully verified. The following **non-English multilingual/translation** items are known and actively queued for our immediate v1.1.1 fix pass:
1. **Declarative vs. Interrogative `Have` in Two-Way Translation:** In English-to-Spanish Two-Way Translation, multi-tap declarative `I → have → pain` can currently map `have` via the interrogative `Have` concept (`Yo Han dolor`) instead of declarative `tengo`.
2. **Chinese/Japanese Multi-Tap Prediction Lookup:** No-space CJK multi-tap suffix lookup currently inserts a space between tokens (e.g. `怎么 → 样`), which can miss joined CJK rules like `怎么样`.
3. **German Gender/Number Agreement:** A few German possessive question continuations (`Sind meine Brille`, `Ist dein Mutter`) need grammatical agreement polish.
4. **Multilingual Visual Chain Harness Coverage:** `scripts/audit-chains.mjs` currently automates full browser walkthroughs for English; representative 12-language browser chains are being added in v1.1.1.
