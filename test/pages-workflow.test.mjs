import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Node 24 releases checked 2026-12-31. A later major still satisfies the floor.
const MIN_MAJOR = {
  'actions/checkout': 7,
  'actions/configure-pages': 6,
  'actions/upload-pages-artifact': 5,
  'actions/deploy-pages': 5,
};

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function usesLines(workflow) {
  return [...workflow.matchAll(/^\s*uses:\s*['"]?([^'"\s#]+)['"]?/gm)].map((m) => m[1]);
}

function parsePin(spec) {
  const match = spec.match(/^(.+)@v(\d+)(?:\.\d+)*$/);
  if (!match) return null;
  return { action: match[1], major: Number(match[2]) };
}

// upload-pages-artifact v4+ omits names starting with "." unless include-hidden-files is set.
function hiddenSegments(spec) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(spec)) return [];
  const rel = spec.replace(/^\.\//, '').split(/[?#]/)[0];
  if (rel === '' || rel === '.' || rel.endsWith('/')) return [];
  return rel.split('/').filter((seg) => seg !== '' && seg !== '.' && seg !== '..' && seg.startsWith('.'));
}

describe('Pages workflow action versions', () => {
  const workflow = read('.github/workflows/pages.yml');
  const uses = usesLines(workflow);

  it('pins every uses: line at or above the Node 24 minimum major', () => {
    assert.ok(uses.length > 0, 'pages.yml has no uses: lines');
    for (const spec of uses) {
      const pin = parsePin(spec);
      assert.ok(pin, `uses: ${spec} is not a @vN major pin`);
      const min = MIN_MAJOR[pin.action];
      assert.ok(min !== undefined, `unexpected action ${pin.action} (not in the Node 24 pin set)`);
      assert.ok(
        pin.major >= min,
        `${pin.action}@v${pin.major} is below the Node 24 minimum v${min}`,
      );
    }
  });

  it('still references each upgraded Pages action', () => {
    const present = new Set(uses.map((spec) => parsePin(spec)?.action));
    for (const action of Object.keys(MIN_MAJOR)) {
      assert.ok(present.has(action), `pages.yml no longer uses ${action}`);
    }
  });
});

describe('precached assets are not dotfiles', () => {
  it('has no hidden path in sw.js ASSETS', () => {
    const sw = read('sw.js');
    const block = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(block, 'ASSETS list missing from sw.js');
    const specs = [...block[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
    assert.ok(specs.length > 0, 'ASSETS list is empty');
    const hidden = specs.filter((spec) => hiddenSegments(spec).length > 0);
    assert.deepEqual(
      hidden,
      [],
      'upload-pages-artifact v4+ leaves dotfiles out of the artifact by default',
    );
  });

  it('copy_app does not copy a dotfile', () => {
    const workflow = read('.github/workflows/pages.yml');
    const copyApp = workflow.match(/for f in ([^;]+);/);
    assert.ok(copyApp, 'copy_app file list missing from pages.yml');
    const names = copyApp[1].trim().split(/\s+/);
    assert.ok(names.length > 0, 'copy_app file list is empty');
    const hidden = names.filter((name) => name.split('/').some((seg) => seg.startsWith('.')));
    assert.deepEqual(hidden, [], 'copy_app must not rely on a dotfile surviving the Pages artifact');
  });
});
