/**
 * Original in-house SVG face artwork for the 0–10 self-report pain screen.
 *
 * Artwork and wording are original geometric works of Ohgur Labs (2027-01-02).
 * All illustrations are isolated behind this single module so they can be
 * audited or replaced without changing UI logic.
 *
 * Uses viewBox, role="img", currentColor, and CSS custom properties so faces
 * adapt cleanly to both default and night themes.
 */

export const PAIN_FACE_CAPTIONS = Object.freeze({
  face0: 'No pain',
  face1: 'A little pain',
  face2: 'Some pain',
  face3: 'More pain',
  face4: 'A lot of pain',
  face5: 'Worst pain',
});

export const PAIN_FACE_CAPTION_KEYS = Object.freeze({
  face0: 'face0',
  face1: 'face1',
  face2: 'face2',
  face3: 'face3',
  face4: 'face4',
  face5: 'face5',
});

export const PAIN_FACES = Object.freeze({
  // face0 -> level 0 (none): neutral brows, calm open eyes, flat horizontal mouth.
  face0: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="No pain" fill="none">
  <title>No pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <line x1="18" y1="20" x2="26" y2="20" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.75" stroke-linecap="round"/>
  <line x1="38" y1="20" x2="46" y2="20" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.75" stroke-linecap="round"/>
  <circle cx="22" cy="27.5" r="2.6" fill="var(--pain-face-stroke, currentColor)"/>
  <circle cx="42" cy="27.5" r="2.6" fill="var(--pain-face-stroke, currentColor)"/>
  <line x1="22" y1="42" x2="42" y2="42" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
</svg>`,

  // face1 -> level 2 (mild): slight brow tilt, open eyes, subtle downward mouth curve.
  face1: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="A little pain" fill="none">
  <title>A little pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <line x1="17.5" y1="21" x2="26.5" y2="19.2" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.75" stroke-linecap="round"/>
  <line x1="37.5" y1="19.2" x2="46.5" y2="21" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.75" stroke-linecap="round"/>
  <ellipse cx="22" cy="27.5" rx="2.6" ry="2.2" fill="var(--pain-face-stroke, currentColor)"/>
  <ellipse cx="42" cy="27.5" rx="2.6" ry="2.2" fill="var(--pain-face-stroke, currentColor)"/>
  <path d="M22 43.2 Q32 39.6 42 43.2" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
</svg>`,

  // face2 -> level 4 (moderate): lowered inner brows, narrowed oval eyes, mild discomfort curve.
  face2: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Some pain" fill="none">
  <title>Some pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <line x1="17" y1="19" x2="26.5" y2="21.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.9" stroke-linecap="round"/>
  <line x1="37.5" y1="21.8" x2="47" y2="19" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.9" stroke-linecap="round"/>
  <ellipse cx="22" cy="28" rx="3" ry="1.8" fill="var(--pain-face-stroke, currentColor)"/>
  <ellipse cx="42" cy="28" rx="3" ry="1.8" fill="var(--pain-face-stroke, currentColor)"/>
  <path d="M20.5 44.5 Q32 37.5 43.5 44.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
</svg>`,

  // face3 -> level 6 (moderate): knitted brows with center furrow, squinted slit eyes, deeper curve.
  face3: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="More pain" fill="none">
  <title>More pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <line x1="16.5" y1="18.2" x2="27" y2="22.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
  <line x1="37" y1="22.8" x2="47.5" y2="18.2" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
  <line x1="32" y1="18.5" x2="32" y2="23.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.2" stroke-linecap="round"/>
  <line x1="18" y1="28.5" x2="26.5" y2="29" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
  <line x1="37.5" y1="29" x2="46" y2="28.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round"/>
  <path d="M19.5 45.8 Q32 35.8 44.5 45.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.1" stroke-linecap="round"/>
</svg>`,

  // face4 -> level 8 (severe): furrowed brows, tight chevron squinted eyes, clenched open grimace.
  face4: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="A lot of pain" fill="none">
  <title>A lot of pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <path d="M16 17.5 L26.5 22.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.1" stroke-linecap="round"/>
  <path d="M48 17.5 L37.5 22.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.1" stroke-linecap="round"/>
  <line x1="32" y1="17.5" x2="32" y2="23" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.2" stroke-linecap="round"/>
  <polyline points="17.5,25.5 25.5,29 17.5,32.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
  <polyline points="46.5,25.5 38.5,29 46.5,32.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="20" y="39" width="24" height="9" rx="4.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3"/>
  <line x1="21.5" y1="43.5" x2="42.5" y2="43.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.1"/>
</svg>`,

  // face5 -> level 10 (severe): maximal furrow, tightly pinched eyes, wide clenched grimace, tension marks.
  face5: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Worst pain" fill="none">
  <title>Worst pain</title>
  <circle cx="32" cy="32" r="26" fill="var(--pain-face-bg, none)" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.2"/>
  <path d="M15.5 16.5 L27 22.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M48.5 16.5 L37 22.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="30" y1="16.5" x2="30" y2="22.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.1" stroke-linecap="round"/>
  <line x1="34" y1="16.5" x2="34" y2="22.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.1" stroke-linecap="round"/>
  <polyline points="16.5,24.8 25.5,28.8 16.5,32.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <polyline points="47.5,24.8 38.5,28.8 47.5,32.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="17.5" y="38" width="29" height="11.5" rx="5.2" stroke="var(--pain-face-stroke, currentColor)" stroke-width="3.1"/>
  <line x1="19" y1="43.8" x2="45" y2="43.8" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2.2"/>
  <line x1="27" y1="38.5" x2="27" y2="49" stroke="var(--pain-face-stroke, currentColor)" stroke-width="1.8"/>
  <line x1="37" y1="38.5" x2="37" y2="49" stroke="var(--pain-face-stroke, currentColor)" stroke-width="1.8"/>
  <line x1="11.5" y1="21.5" x2="14" y2="23.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2" stroke-linecap="round"/>
  <line x1="52.5" y1="21.5" x2="50" y2="23.5" stroke="var(--pain-face-stroke, currentColor)" stroke-width="2" stroke-linecap="round"/>
</svg>`,
});
