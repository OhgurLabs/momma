# Release Notes — Momma’s Voice

## v1.1.2 (2026-12-30)

### What’s New
- **Inline Word & Name Finder (`🔍` in Top Bar):** Tap `🔍` at any point mid-sentence to find a word or specific name without losing the sentence you are building.
- **Big Touch-Friendly A–Z Quick-Letter Grid:** All 26 letters are immediately visible in a zero-scroll tactile grid (or tap the search box to type with the phone keyboard). Tapping `R` narrows to `Rachel / Rebecca / Randy…`; tapping `E` refines `Re` straight to `Rebecca`.
- **400+ First Names & 600+ Everyday Words Built In (100% Offline):** Includes common A–Z first names, family/caregiver contacts, hospital/home/email/sports words, plus a 1-tap `Use "<typed>"` tile for any custom or hyper-specific name.
- **Search & Email Chains:** Added natural multi-step prediction chains for `I → want → to → search → my email → for`, `Can → you → check my email → for`, `find`, and `look up`.

---

## v1.1.1 (2026-12-30)

### Fixed (All v1.1.0 Multilingual Known Issues Resolved)
- **Declarative vs. Interrogative `Have` in Two-Way Translation:** Separated declarative and interrogative auxiliary concepts so `I → have → pain` translates cleanly across Spanish and all 12 languages without misclassifying declarative `have`.
- **CJK No-Space Multi-Tap Prediction Lookup:** Made localized suffix matching language-aware for no-space languages (`zh`, `ja`), fixing multi-tap lookups like `怎么 → 样` (`怎么样`).
- **German Agreement Polish:** Fixed German possessive question agreement (`Ist meine Brille`, `Ist deine Mutter`) with updated grammatical assertions.
- **12-Language Visual Chain Harness:** Extended `scripts/audit-chains.mjs` to exercise representative complete clinical & family chains across all 12 supported languages.

---

## v1.1.0 (2026-12-30)

### What’s New
- **Core Everyday Starters on Home Page 2:** Added **`How`**, **`Are`**, **`Is`**, **`Do`**, **`We`**, **`Where`**, **`Who`**, **`Please`**, **`My`**, **`He`**, **`She`**, and **`They`** on Page 2 of Home (preserving Page 1 muscle memory untouched).
- **Deep 4–5 Word Family & Possessive Chains:** Natural multi-step flows (`How → is → your → dad → doing`, `How → are → you → doing → today`, `Are → my → glasses → here`, `You → are → going to → be → okay`) with dynamic editable `People` propagation into `How is` and `Is`.
- **Reproducible Chain Audit Harness (`scripts/audit-chains.mjs`):** Automated multi-board graph completeness + real headless browser walkthroughs.
- **12 Offline Languages & Two-Way Translation Mode:** Added **Hmong (`Hmoob`)** and **Armenian (`Հայերեն`)** alongside English, Spanish, Mandarin Chinese, Hindi, Arabic (RTL), French, Portuguese (`pt-BR`/`pt-PT`), German, Japanese, and Korean, plus offline Display ↔ Speak Two-Way Translation with 1-tap `Flip`.
