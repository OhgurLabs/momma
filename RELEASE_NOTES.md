# Release Notes — Momma’s Voice

## v1.1.1 (2026-12-30)

### What’s Fixed
Resolved the four multilingual findings from PR review `rv_1798651718205_d134f7` (drake). These were the Known Issues tracked at v1.1.0; they are closed in this release.

1. **Declarative vs. Interrogative auxiliaries in Two-Way Translation:** Questions-board tiles such as `q.have` (and colliding interrogative auxiliaries including `q.would`, `q.should`, `q.may`, `q.was`, `q.were`, `q.is`, `q.are`, and `q.will`) no longer hijack declarative token lookups. Declarative `have` maps to `core.have` (Spanish `tengo`, and the matching declarative form in each other language). Clinical chain `I → have → pain` now translates to Spanish as `Yo tengo dolor`, with no untranslated fragments — not `Yo Han dolor`.
2. **Chinese/Japanese no-space prediction lookup:** Localized suffix matching is language-aware for no-space languages (`zh`, `ja`). Multi-tap Chinese `怎么 → 样` now matches the joined rule `怎么样` (not `怎么 样`) and keeps the family continuations (`你的`, `爸爸`, `妈妈`, `家人`). Japanese multi-token continuations join the same way, without a space between tiles.
3. **German gender/number agreement:** Plural `Sind meine` no longer offers singular nouns (`Brille`, `Familie`); continuations such as `Sind meine Schuhe` stay plural. Singular feminine nouns use `ist meine` / `deine` (`Ist deine Mutter`, `Ist meine Brille`, `Ist meine Familie`). Masculine and neuter nouns stay with `ist dein` / `dein` (`Ist dein Vater`, plus `Tag`, `Rücken`, `Bruder`, `Sohn`, `Handy`). `Ist dein Mutter` is gone.
4. **12-language visual chain harness:** `scripts/audit-chains.mjs` now walks representative complete family and clinical chains across all 12 languages (`en`, `es`, `zh`, `hi`, `ar`, `fr`, `pt`, `de`, `ja`, `ko`, `hmn`, `hy`), both in headless Chromium and in the deterministic `--no-browser` check. Assertions cover the expected localized sentence, Arabic RTL, Chinese/Japanese no-space joining (including `怎么 → 样`), grammatical German agreement, clinical translation safety, and zero horizontal overflow, bottom clipping, mid-word wraps, or empty/duplicate tiles.

- **Service Worker Cache:** Bumped to `momma-voice-v19` so installed PWAs pick up the update cleanly on reload.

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
