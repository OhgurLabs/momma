# Pain Scale Artwork and Wording Provenance

## Authorship and Creation Date

- **Author / Owner:** Ohgur Labs
- **Creation Date:** 2027-01-02
- **Scope:**
  - `pain-faces.js` — six original geometric inline SVG face illustrations (`face0`–`face5`) and pain-focused captions (`No pain`, `A little pain`, `Some pain`, `More pain`, `A lot of pain`, `Worst pain`).
  - `pain-scale.js` — numeric 0–10 rating model, severity bands (`none`, `mild`, `moderate`, `severe`), explicit face-to-number mapping (`face0 → 0`, `face1 → 2`, `face2 → 4`, `face3 → 6`, `face4 → 8`, `face5 → 10`), and sentence formatting helper.

All artwork, geometry, structure, and wording are **original works** created independently in-house by Ohgur Labs. No third-party illustrations, templates, or tracings were used.

## Replaceable Asset Architecture

All face artwork is isolated behind a single module (`pain-faces.js`) so the illustrations can be independently audited, updated, or replaced without modifying application logic or the numeric rating model (`pain-scale.js`).

Each illustration uses standard SVG primitives inside `viewBox="0 0 64 64"`, sets `role="img"` and `<title>`, and styles strokes via `currentColor` / CSS custom properties for compatibility with both default and night themes.

## Licensing Rationale

- **0–10 Numeric Rating Scale (NRS):** A 0–10 numeric pain rating is a general clinical communication **method**, not a copyrighted artwork or proprietary asset.
- **Excluded Third-Party Scales:** This repository deliberately excludes **Wong-Baker**, **FPS-R** (Faces Pain Scale – Revised), and **FLACC**. None of their artwork, visual designs, names, scoring instructions, or wording are included, traced, copied, or adapted in shipped application files.
- **Wording Choice:** Captions describe pain intensity directly, beginning from a neutral "No pain" expression rather than positive/negative mood wording.

## Clinical and Safety Disclaimer

This pain-response screen is a **self-report communication aid** designed solely to help a user express their perceived pain level to a caregiver or clinician. It is **not clinically validated**, is **not a medical device**, and **does not diagnose**, assess, or recommend treatment for any condition. Clinical evaluation always remains the responsibility of qualified healthcare professionals.

## Privacy and Offline Operation

- Operates completely offline with zero network calls; `pain-scale.js` and `pain-faces.js` are precached in `sw.js` and included in the offline single-file build script.
- Does not persist, log, or transmit pain ratings beyond normal local in-memory UI state.
