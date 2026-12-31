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

function jobSteps(workflow) {
  const job = workflow.match(/^  build-and-deploy:[\s\S]*$/m);
  assert.ok(job, 'build-and-deploy job missing');
  const steps = [];
  let current = null;
  for (const line of job[0].split('\n')) {
    if (/^ {6}- /.test(line)) {
      if (current) steps.push(current.join('\n'));
      current = [line];
    } else if (current) {
      current.push(line);
    }
  }
  if (current) steps.push(current.join('\n'));
  return steps;
}

function stepField(step, key) {
  const match = step.match(new RegExp(`^\\s+${key}:\\s*(.*)$`, 'm'));
  if (!match) return null;
  return match[1].trim();
}

// GitHub ANDs a bare if with success() unless the expression already calls a status function.
// continue-on-error leaves the job successful, so an outcome check still runs; failure() does not.
function stepRuns(ifExpr, state, jobFailed) {
  if (!ifExpr) return !jobFailed;
  const hasStatus = /\b(?:failure|success|always|cancelled)\(\)/.test(ifExpr);
  let ok = hasStatus ? true : !jobFailed;
  if (/\bfailure\(\)/.test(ifExpr)) ok = jobFailed;
  else if (/\balways\(\)/.test(ifExpr)) ok = true;
  else if (/\bcancelled\(\)/.test(ifExpr)) ok = false;
  const ref = ifExpr.match(/steps\.([A-Za-z0-9_]+)\.outcome\s*==\s*'failure'/);
  if (ref) ok = ok && state[ref[1]] === 'failure';
  return ok;
}

describe('Pages deploy retry', () => {
  const workflow = read('.github/workflows/pages.yml');
  const steps = jobSteps(workflow);
  const deploys = steps.filter((step) => /uses:\s*actions\/deploy-pages@v5\b/.test(step));
  const uploads = steps.filter((step) => /uses:\s*actions\/upload-pages-artifact@/.test(step));
  const ids = ['deployment', 'deployment_retry_1', 'deployment_retry_2'];

  it('uses exactly three deploy-pages attempts and one upload', () => {
    assert.equal(deploys.length, 3, 'expected exactly three actions/deploy-pages steps');
    assert.equal(uploads.length, 1, 'a second upload of the same artifact name is rejected');
    const uploadAt = steps.indexOf(uploads[0]);
    assert.ok(uploadAt >= 0 && uploadAt < steps.indexOf(deploys[0]), 'upload must precede every deploy attempt');
    for (let i = 1; i < deploys.length; i++) {
      const between = steps.slice(steps.indexOf(deploys[i - 1]) + 1, steps.indexOf(deploys[i]));
      assert.equal(
        between.some((step) => /upload-pages-artifact/.test(step)),
        false,
        'do not re-upload the artifact between deploy attempts',
      );
    }
  });

  it('continues on error for only the first two attempts', () => {
    assert.deepEqual(deploys.map((step) => stepField(step, 'id')), ids);
    assert.equal(stepField(deploys[0], 'continue-on-error'), 'true');
    assert.equal(stepField(deploys[1], 'continue-on-error'), 'true');
    assert.equal(stepField(deploys[2], 'continue-on-error'), null);
    assert.equal(deploys.filter((step) => /continue-on-error:/.test(step)).length, 2);
  });

  it('retries only when the previous attempt outcome is failure', () => {
    assert.equal(stepField(deploys[0], 'if'), null, 'the first attempt always runs');
    assert.match(stepField(deploys[1], 'if'), /^steps\.deployment\.outcome == 'failure'$/);
    assert.match(stepField(deploys[2], 'if'), /^steps\.deployment_retry_1\.outcome == 'failure'$/);
    for (const line of workflow.match(/^\s*if:.*$/gm) || []) {
      assert.equal(/\bconclusion\b/.test(line), false, `condition must use outcome, not conclusion: ${line.trim()}`);
    }

    const backoff1 = steps[steps.indexOf(deploys[1]) - 1];
    const backoff2 = steps[steps.indexOf(deploys[2]) - 1];
    assert.equal(stepField(backoff1, 'if'), stepField(deploys[1], 'if'));
    assert.equal(stepField(backoff2, 'if'), stepField(deploys[2], 'if'));
    assert.match(backoff1, /echo "::warning::Pages deploy attempt 1 failed/);
    assert.match(backoff1, /^ {10}sleep 30$/m);
    assert.match(backoff2, /echo "::warning::Pages deploy attempt 2 failed/);
    assert.match(backoff2, /^ {10}sleep 90$/m);
  });

  it('falls back environment.url across all three attempt ids', () => {
    const envUrl = workflow.match(/^ {6}url: (.+)$/m);
    assert.ok(envUrl, 'environment.url missing');
    const refs = [...envUrl[1].matchAll(/steps\.([A-Za-z0-9_]+)\.outputs\.page_url/g)].map((m) => m[1]);
    assert.deepEqual(refs, ids);
    assert.match(envUrl[1], /\|\|/);
  });

  it('emits a visible error only after every deploy attempt has failed', () => {
    const report = steps.find((step) => /::error::all three deploy attempts failed/.test(step));
    assert.ok(report, 'missing ::error:: that all three deploy attempts failed');
    assert.ok(steps.indexOf(report) > steps.indexOf(deploys[2]));
    const gate = stepField(report, 'if');
    assert.match(gate, /\bfailure\(\)/);
    assert.match(gate, /steps\.deployment_retry_2\.outcome == 'failure'/);
  });

  it('keeps a skipped retry from starting a later attempt, and resolves the successful url', () => {
    const envUrl = workflow.match(/^ {6}url: (.+)$/m)[1];
    const urlRefs = [...envUrl.matchAll(/steps\.([A-Za-z0-9_]+)\.outputs\.page_url/g)].map((m) => m[1]);
    const report = steps.find((step) => /::error::all three deploy attempts failed/.test(step));

    function simulate(results) {
      const state = {};
      const outputs = {};
      let jobFailed = false;
      const ran = [];
      const slept = [];
      for (let i = 0; i < deploys.length; i++) {
        const backoff = i === 0 ? null : steps[steps.indexOf(deploys[i]) - 1];
        if (backoff && stepRuns(stepField(backoff, 'if'), state, jobFailed)) {
          slept.push(i === 1 ? 30 : 90);
        }
        const id = ids[i];
        if (!stepRuns(stepField(deploys[i], 'if'), state, jobFailed)) {
          state[id] = 'skipped';
          outputs[id] = '';
          continue;
        }
        ran.push(id);
        const failed = results[i] === 'failure';
        state[id] = failed ? 'failure' : 'success';
        outputs[id] = failed ? '' : `https://pages.example/${id}`;
        if (failed && stepField(deploys[i], 'continue-on-error') !== 'true') jobFailed = true;
      }
      const reported = stepRuns(stepField(report, 'if'), state, jobFailed);
      const pageUrl = urlRefs.reduce((chosen, id) => chosen || outputs[id] || '', '');
      return { ran, slept, jobFailed, reported, pageUrl, state };
    }

    const first = simulate(['success', 'failure', 'failure']);
    assert.deepEqual(first.ran, ['deployment']);
    assert.deepEqual(first.slept, []);
    assert.equal(first.state.deployment_retry_1, 'skipped');
    assert.equal(first.state.deployment_retry_2, 'skipped');
    assert.equal(first.jobFailed, false);
    assert.equal(first.reported, false);
    assert.equal(first.pageUrl, 'https://pages.example/deployment');

    const second = simulate(['failure', 'success', 'failure']);
    assert.deepEqual(second.ran, ['deployment', 'deployment_retry_1']);
    assert.deepEqual(second.slept, [30]);
    assert.equal(second.state.deployment_retry_2, 'skipped');
    assert.equal(second.jobFailed, false);
    assert.equal(second.reported, false);
    assert.equal(second.pageUrl, 'https://pages.example/deployment_retry_1');

    const third = simulate(['failure', 'failure', 'success']);
    assert.deepEqual(third.ran, ids);
    assert.deepEqual(third.slept, [30, 90]);
    assert.equal(third.jobFailed, false);
    assert.equal(third.reported, false);
    assert.equal(third.pageUrl, 'https://pages.example/deployment_retry_2');

    const exhausted = simulate(['failure', 'failure', 'failure']);
    assert.deepEqual(exhausted.ran, ids);
    assert.deepEqual(exhausted.slept, [30, 90]);
    assert.equal(exhausted.jobFailed, true);
    assert.equal(exhausted.reported, true);
    assert.equal(exhausted.pageUrl, '');
  });
});
