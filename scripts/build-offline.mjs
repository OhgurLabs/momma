import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const preds = fs.readFileSync(path.join(root, 'predictions.js'), 'utf8')
  .replace(/^export\s+/gm, '');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8')
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/predictions\.js['"];?\s*/m, '')
  .replace(/if\s*\('serviceWorker' in navigator\)\s*\{[\s\S]*?\n\}/m, '// offline single-file mode');

const bundled = html
  .replace('<link rel="manifest" href="./manifest.webmanifest" />', '')
  .replace('<link rel="stylesheet" href="./styles.css" />', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="./app.js"></script>', `<script>\n(function(){\n${preds}\n${app}\n})();\n</script>`);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'momma-voice-offline.html'), bundled, 'utf8');
console.log('Built dist/momma-voice-offline.html', bundled.length, 'bytes');
