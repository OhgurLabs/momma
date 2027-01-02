import fs from 'node:fs';
import path from 'node:path';

const stripLocalImport = (modPathPattern) =>
  new RegExp(
    `^import\\s+(?:(?:(?:[A-Za-z_$][\\w$]*\\s*,\\s*)?\\{[^}]*\\}|\\*\\s+as\\s+[A-Za-z_$][\\w$]*|[A-Za-z_$][\\w$]*)\\s+from\\s+)?['"]${modPathPattern}['"];?\\s*`,
    'gm'
  );

const stripExports = (src) =>
  src
    .replace(/^export\s*\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?;?\s*/gm, '')
    .replace(/^export\s+default\s+/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const langs = fs.readFileSync(path.join(root, 'langs.js'), 'utf8')
  .replace(/^export\s+/gm, '');
const matrix = stripExports(
  fs.readFileSync(path.join(root, 'matrix.js'), 'utf8')
);
const preds = fs.readFileSync(path.join(root, 'predictions.js'), 'utf8')
  .replace(stripLocalImport('\\.\\/langs\\.js'), '')
  .replace(stripLocalImport('\\.\\/matrix\\.js'), '')
  .replace(/^export\s*\{[\s\S]*?\};?\s*/m, '')
  .replace(/^export\s+/gm, '');
const searchVocab = stripExports(
  fs.readFileSync(path.join(root, 'search-vocab.js'), 'utf8')
);
const painScalePath = path.join(root, 'pain-scale.js');
const painScale = fs.existsSync(painScalePath)
  ? stripExports(fs.readFileSync(painScalePath, 'utf8'))
  : '';
const painFacesPath = path.join(root, 'pain-faces.js');
const painFaces = fs.existsSync(painFacesPath)
  ? stripExports(
      fs.readFileSync(painFacesPath, 'utf8')
        .replace(stripLocalImport('\\.\\/pain-scale\\.js'), '')
    )
  : '';
const ttsNeuralPath = path.join(root, 'tts-neural.js');
const ttsNeural = fs.existsSync(ttsNeuralPath)
  ? stripExports(
      fs.readFileSync(ttsNeuralPath, 'utf8')
        .replace(stripLocalImport('\\.\\/(?:langs|predictions)\\.js'), '')
    )
  : '';
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8')
  .replace(stripLocalImport('\\.\\/predictions\\.js'), '')
  .replace(stripLocalImport('\\.\\/pain-scale\\.js'), '')
  .replace(stripLocalImport('\\.\\/pain-faces\\.js'), '')
  .replace(stripLocalImport('\\.\\/search-vocab\\.js'), '')
  .replace(stripLocalImport('\\.\\/tts-neural\\.js'), '')
  .replace(/if\s*\('serviceWorker' in navigator\)\s*\{[\s\S]*?\n\}/m, '// offline single-file mode');

const bundled = html
  .replace('<link rel="manifest" href="./manifest.webmanifest" />', '')
  .replace('<link rel="stylesheet" href="./styles.css" />', () => `<style>\n${css}\n</style>`)
  .replace(
    '<script type="module" src="./app.js"></script>',
    () => `<script>\n(function(){\n${langs}\n${matrix}\n${preds}\n${painScale}\n${painFaces}\n${searchVocab}\n${ttsNeural}\n${app}\n})();\n</script>`
  );

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'momma-voice-offline.html'), bundled, 'utf8');
for (const name of ['LICENSE', 'ADDITIONAL-PERMISSIONS.md', 'NOTICE']) {
  fs.copyFileSync(path.join(root, name), path.join(root, 'dist', name));
}
console.log('Built dist/momma-voice-offline.html', bundled.length, 'bytes');
