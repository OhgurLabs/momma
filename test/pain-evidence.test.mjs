import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EVIDENCE_DIR,
  MANIFEST_PATH,
  MIN_TAP_TARGET_PX,
  ROOT_DIR,
  STATES,
  THEMES,
  VIEWPORTS,
  parsePngDimensions,
  screenshotFileName,
  sha256Buffer,
} from '../scripts/capture-pain-evidence.mjs';

function loadManifest() {
  assert.ok(fs.existsSync(MANIFEST_PATH), `Missing manifest: ${path.relative(ROOT_DIR, MANIFEST_PATH)}`);
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

describe('pain-scale evidence manifest and screenshots', () => {
  it('contains valid metadata and zero network, external, or runtime errors', () => {
    const manifest = loadManifest();
    assert.equal(manifest.schemaVersion, 1);
    assert.match(manifest.testedCommit, /^[0-9a-f]{40}$/, 'testedCommit must be a 40-char git SHA');
    assert.equal(typeof manifest.branch, 'string');
    assert.ok(manifest.branch.length > 0, 'branch must be non-empty');
    assert.ok(Array.isArray(manifest.networkErrors), 'networkErrors must be an array');
    assert.ok(Array.isArray(manifest.externalRequests), 'externalRequests must be an array');
    assert.ok(Array.isArray(manifest.runtimeErrors), 'runtimeErrors must be an array');
    assert.equal(manifest.networkErrors.length, 0, `Unexpected network errors: ${JSON.stringify(manifest.networkErrors)}`);
    assert.equal(manifest.externalRequests.length, 0, `Unexpected external requests: ${JSON.stringify(manifest.externalRequests)}`);
    assert.equal(manifest.runtimeErrors.length, 0, `Unexpected runtime errors: ${JSON.stringify(manifest.runtimeErrors)}`);
    assert.equal(manifest.summary.networkErrorsCount, 0);
    assert.equal(manifest.summary.externalRequestsCount, 0);
    assert.equal(manifest.summary.runtimeErrorsCount, 0);
  });

  it('covers all 4 viewports × 2 themes × 6 states (48 PNGs) with no stale files', () => {
    const manifest = loadManifest();
    const expectedCount = VIEWPORTS.length * THEMES.length * STATES.length;
    assert.equal(expectedCount, 48);
    assert.equal(manifest.summary.expectedScreenshots, expectedCount);
    assert.equal(manifest.summary.capturedScreenshots, expectedCount);
    assert.equal(manifest.screenshots.length, expectedCount);

    const seenKeys = new Set();
    for (const entry of manifest.screenshots) {
      const key = `${entry.viewport}__${entry.theme}__${entry.state}`;
      assert.ok(!seenKeys.has(key), `Duplicate screenshot entry: ${key}`);
      seenKeys.add(key);
    }

    const expectedFiles = new Set();
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        for (const state of STATES) {
          const key = `${vp.name}__${theme}__${state.id}`;
          assert.ok(seenKeys.has(key), `Missing screenshot entry: ${key}`);
          expectedFiles.add(screenshotFileName(vp.name, theme, state.id));
        }
      }
    }

    const diskPngs = fs.readdirSync(EVIDENCE_DIR).filter((name) => name.endsWith('.png'));
    assert.equal(diskPngs.length, expectedCount, `Expected ${expectedCount} PNG files on disk, found ${diskPngs.length}`);
    for (const fileName of diskPngs) {
      assert.ok(expectedFiles.has(fileName), `Unexpected stale PNG on disk: ${fileName}`);
    }
  });

  it('matches disk byte sizes, PNG dimensions, and sha256 hashes for every screenshot', () => {
    const manifest = loadManifest();
    const stateMap = new Map(STATES.map((s) => [s.id, s]));
    const vpMap = new Map(VIEWPORTS.map((v) => [v.name, v]));

    for (const entry of manifest.screenshots) {
      const vp = vpMap.get(entry.viewport);
      const state = stateMap.get(entry.state);
      assert.ok(vp, `Unknown viewport in manifest: ${entry.viewport}`);
      assert.ok(state, `Unknown state in manifest: ${entry.state}`);
      assert.ok(THEMES.includes(entry.theme), `Unknown theme in manifest: ${entry.theme}`);

      const expectedFileName = screenshotFileName(vp.name, entry.theme, state.id);
      assert.equal(entry.fileName, expectedFileName);
      assert.equal(entry.file, `docs/pain-scale-evidence/${expectedFileName}`);
      assert.equal(entry.selectedLevel, state.selectLevel);
      assert.equal(entry.expectedBand, state.expectedBand);

      const absPath = path.join(ROOT_DIR, entry.file);
      assert.ok(fs.existsSync(absPath), `Missing PNG file: ${entry.file}`);
      const buf = fs.readFileSync(absPath);
      assert.ok(buf.length > 0, `Empty PNG file: ${entry.file}`);
      assert.equal(entry.bytes, buf.length, `Byte size mismatch for ${entry.file}`);

      const dims = parsePngDimensions(buf);
      assert.equal(entry.width, dims.width, `Width mismatch for ${entry.file}`);
      assert.equal(entry.height, dims.height, `Height mismatch for ${entry.file}`);
      assert.equal(entry.width, vp.width * vp.deviceScaleFactor, `Expected scaled pixel width for ${entry.file}`);
      assert.equal(entry.height, vp.height * vp.deviceScaleFactor, `Expected scaled pixel height for ${entry.file}`);

      const actualSha = sha256Buffer(buf);
      assert.match(entry.sha256, /^[0-9a-f]{64}$/, `Invalid sha256 format for ${entry.file}`);
      assert.equal(entry.sha256, actualSha, `SHA-256 mismatch for ${entry.file}`);
    }
  });

  it('records complete tap-target, WCAG contrast, severity-text, and overflow metrics per viewport and theme', () => {
    const manifest = loadManifest();
    const expectedTargetsPerVpTheme = 1 + 1 + 6 + 11 + 3; // #btn-pain + close + 6 faces + 11 nums + 3 ctrl btns = 22
    assert.equal(manifest.summary.minTapTargetRequiredPx, MIN_TAP_TARGET_PX);
    assert.equal(manifest.summary.totalTargetsChecked, VIEWPORTS.length * THEMES.length * expectedTargetsPerVpTheme);
    assert.ok(manifest.summary.totalContrastChecked > 0);

    for (const vp of VIEWPORTS) {
      assert.ok(manifest.measurements[vp.name], `Missing measurements for viewport ${vp.name}`);
      for (const theme of THEMES) {
        const rec = manifest.measurements[vp.name][theme];
        assert.ok(rec, `Missing measurements for ${vp.name}/${theme}`);

        // Main screen
        assert.equal(rec.main.themeClass, theme);
        assert.equal(rec.main.storedTheme, theme);
        assert.equal(rec.main.modalHidden, true);
        assert.ok(rec.main.targets.some((t) => t.id === 'btn-pain'));
        assert.ok(rec.main.contrast.some((c) => c.id === 'btn-pain'));
        assert.equal(typeof rec.main.overflow.horizontalOverflow, 'boolean');

        // Unselected modal
        assert.equal(rec.modalUnselected.themeClass, theme);
        assert.equal(rec.modalUnselected.modalHidden, false);
        assert.equal(rec.modalUnselected.resultBand, 'empty');
        assert.deepEqual(rec.modalUnselected.selectedNums, []);
        assert.deepEqual(rec.modalUnselected.selectedFaces, []);
        // Unselected default style is 'faces': ONLY 6 faces rendered, 0 numbers
        assert.equal(rec.modalUnselected.faceCount, 6);
        assert.equal(rec.modalUnselected.numCount, 0);
        assert.equal(rec.modalUnselected.repeatDisabled, true);
        assert.equal(rec.modalUnselected.changeDisabled, true);
        assert.equal(rec.modalUnselected.targets.length, 10, `Expected 10 faces-mode tap targets on ${vp.name}/${theme}`);

        const targetIds = new Set(rec.modalUnselected.targets.map((t) => t.id));
        for (const id of ['btn-pain-close', 'btn-pain-repeat', 'btn-pain-change', 'btn-pain-back']) {
          assert.ok(targetIds.has(id), `Missing target ${id} on ${vp.name}/${theme}`);
        }
        for (let i = 0; i < 6; i++) {
          assert.ok(targetIds.has(`face:face${i}`), `Missing face target face${i} on ${vp.name}/${theme}`);
        }
        const numTargetIds = new Set((rec.bands['band-moderate']?.targets || []).map((t) => t.id));
        for (let lvl = 0; lvl <= 10; lvl++) {
          assert.ok(numTargetIds.has(`num:${lvl}`), `Missing number target ${lvl} on ${vp.name}/${theme}`);
        }

        const contrastIds = new Set(rec.modalUnselected.contrast.map((c) => c.id));
        for (const id of ['pain-result:empty:main', 'pain-instructions', 'pain-disclaimer', 'pain-ctrl:back', 'btn-pain-close']) {
          assert.ok(contrastIds.has(id), `Missing contrast record ${id} on ${vp.name}/${theme}`);
        }

        // All 4 severity bands
        for (const state of STATES.filter((s) => s.selectLevel !== null)) {
          const bandRec = rec.bands[state.id];
          assert.ok(bandRec, `Missing band ${state.id} on ${vp.name}/${theme}`);
          assert.equal(bandRec.selectedLevel, state.selectLevel);
          assert.equal(bandRec.resultBand, state.expectedBand);
          assert.ok(bandRec.resultSeverityText.length > 0, `Missing severity text for ${state.id}`);
          assert.equal(bandRec.repeatDisabled, false);
          assert.equal(bandRec.changeDisabled, false);
          if (state.painStyle === 'numbers') {
            assert.equal(bandRec.faceCount, 0);
            assert.equal(bandRec.numCount, 11);
            assert.ok(bandRec.selectedNums.includes(state.selectLevel));
          } else {
            assert.equal(bandRec.faceCount, 6);
            assert.equal(bandRec.numCount, 0);
            assert.equal(bandRec.selectedFaces.length, 1);
          }
          const bandContrastIds = new Set(bandRec.contrast.map((c) => c.id));
          assert.ok(bandContrastIds.has(`pain-result:${state.expectedBand}:main`));
          assert.ok(bandContrastIds.has(`pain-result:${state.expectedBand}:severity`));
          assert.ok(bandContrastIds.has('pain-ctrl:repeat'));
          assert.ok(bandContrastIds.has('pain-ctrl:change'));
          assert.ok(bandContrastIds.has('pain-ctrl:back'));
        }
      }
    }
  });
});
