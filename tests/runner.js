// Tiny browser test runner. No dependencies.
const tests = [];

export function test(name, fn) {
  tests.push({ name, fn });
}

export function assertEqual(actual, expected, msg = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${msg} expected ${e}, got ${a}`.trim());
}

export function assertClose(actual, expected, tolerance = 0.001, msg = '') {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg} expected about ${expected}, got ${actual}`.trim());
  }
}

export function assert(condition, msg = 'assertion failed') {
  if (!condition) throw new Error(msg);
}

export async function run(output) {
  const results = [];
  for (const t of tests) {
    try {
      await t.fn();
      results.push({ name: t.name, ok: true });
    } catch (err) {
      results.push({ name: t.name, ok: false, error: err.message });
    }
  }
  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;

  if (output) {
    const summary = document.createElement('p');
    summary.className = failed ? 'summary fail' : 'summary pass';
    summary.textContent = `${passed} passed, ${failed} failed`;
    output.appendChild(summary);
    const list = document.createElement('ul');
    for (const r of results) {
      const li = document.createElement('li');
      li.className = r.ok ? 'pass' : 'fail';
      li.textContent = `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : ' : ' + r.error}`;
      list.appendChild(li);
    }
    output.appendChild(list);
  }
  document.title = `Tests: ${passed} passed, ${failed} failed`;
  window.testResults = { passed, failed, results };
  return results;
}
