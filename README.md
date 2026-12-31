# IRIS — Intuitive Recovery Interface for Speech

Offline-first, stroke-accessible Augmentative and Alternative Communication (AAC) app designed for landscape Android tablets/foldables and web browsers (installable PWA + sideloadable Android APK).

## About / Dedication
IRIS — Intuitive Recovery Interface for Speech. Built in the Neuro ICU for Iris (originally Momma’s Voice). Source-available, currently free during beta.

## Core Goal
Help Mom build natural sentences step-by-step using large, high-contrast starter words and contextual next-word predictions, then speak the sentence clearly out loud — with zero mid-word wrapping, zero cluttered tiny controls, and full offline reliability.

## Key Capabilities
- **Predictive Sentence Builder:** Starter words (`I`, `You`, `We`, `The`, `When`, `What`, `Where`, `Please`, `Can`, `Need`, `Want`, `Pain`, ...) dynamically predict the most likely next words (e.g., `I` → `need`, `want`, `have`, `feel`, `am`, `would like`; `I want` → `to`, `water`, `TV`, `to watch`, `to call`, `food`, `rest`, `basketball`, ...).
- **Personal Vocabulary & Quick Phrases (from Momma's board):** Preserves and elevates her personal words/phrases (`Basketball`, `Girl`, `Friend`, `Pay`, `Check on`, `TV`, `Watch`, `Listen`, `Pain`, `What up doc`, `Call`, `Go`, `Want`) without mid-word breaks.
- **Clear Read-Out-Loud Speech:** Big dedicated **Speak** button + optional speak-each-word feedback, adjustable voice & speech rate, Web Speech API on web + native Android TTS in the sideloaded APK.
- **Easy Editing / Caregiver Mode:** Protected quick-edit mode so family can add/edit personal people, places, shows, medical needs, and custom phrase chains with local persistence + JSON export/import.
- **Web + Android Sideloading:** Works immediately offline as a PWA in Chrome and packages cleanly as a sideloadable Android `.apk` via Capacitor.

## License

Momma's Voice (IRIS) is **source-available** software. The original code and assets in this repository are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) (SPDX: PolyForm-Noncommercial-1.0.0), together with the [additional permission for hospitals, patients, and caregivers](ADDITIONAL-PERMISSIONS.md).

Copyright 2026 Ohgur Labs.

- **Free use:** You may use, modify, and share Momma's Voice for noncommercial and personal purposes under the terms of the license.
- **Hospitals and caregivers:** Any hospital or clinic, whether public, nonprofit, or for-profit, may use Momma's Voice free of charge for patient communication and clinical care, as set out in the [additional permission](ADDITIONAL-PERMISSIONS.md).
- **Commercial use:** Selling Momma's Voice, or incorporating it into a commercial product or service, requires a separate commercial license from Ohgur Labs.

Third-party libraries and speech models are not covered by this license and remain under their own terms. Some optional speech components have additional restrictions. See [NOTICE](NOTICE).
