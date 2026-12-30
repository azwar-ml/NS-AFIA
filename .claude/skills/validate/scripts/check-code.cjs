// Runs the project's independent code checks in parallel. Usage: node check-code.cjs [--build]
const { spawn } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '../../../..');
const api = path.join(root, 'apps', 'api');
// Each check is itself memory-hungry, so leave the machine some headroom.
const limit = Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2), Math.floor(os.freemem() / 1e9)));
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  // Schema validation only needs a well-formed URL; this one cannot reach a database.
  DATABASE_URL: 'postgresql://check:check@127.0.0.1:1/check',
};

function run(name, command, cwd = root) {
  return new Promise(resolve => {
    const started = Date.now();
    let output = '';
    const child = spawn(command, { cwd, env, shell: true });
    child.stdout.on('data', d => (output += d));
    child.stderr.on('data', d => (output += d));
    child.on('error', e => (output += e.message));
    child.on('close', code => resolve({ name, code, output, seconds: ((Date.now() - started) / 1000).toFixed(1) }));
  });
}

async function pool(jobs) {
  const results = [];
  const queue = [...jobs];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) {
      const result = await run(...queue.shift());
      console.log(`${result.code === 0 ? 'PASS' : 'FAIL'}  ${result.name} (${result.seconds}s)`);
      results.push(result);
    }
  }));
  return results;
}

(async () => {
  const listed = await run('list tests', 'node node_modules/jest/bin/jest.js --listTests --json', api);
  let specs = [];
  try {
    specs = JSON.parse(listed.output.trim().split(/\r?\n/).pop());
  } catch { /* handled below */ }
  if (listed.code !== 0 || !specs.length) {
    console.log(`FAIL  test discovery\n${listed.output.slice(-2000)}`);
    process.exitCode = 1;
  }
  const results = await pool([
    // One process per spec file; slowest work goes first.
    ...specs.map(file => [
      `api test ${path.basename(file)}`,
      `node node_modules/jest/bin/jest.js --runInBand --no-cache --runTestsByPath "${file}"`, api,
    ]),
    ['web type-check', 'npm --prefix apps/web run type-check'],
    ['api type-check', 'npm --prefix apps/api run type-check'],
    ['web lint', 'npm --prefix apps/web run lint -- --no-cache'],
    ['api lint', 'npm --prefix apps/api run lint'],
    ['prisma schema', 'node node_modules/prisma/build/index.js validate --schema ../../database/prisma/schema.prisma', api],
  ]);
  if (process.argv.includes('--build')) {
    results.push(...await pool([
      ['api build', 'npm --prefix apps/api run build'],
      ['web build', 'npm --prefix apps/web run build'],
    ]));
  }
  for (const r of results.filter(r => r.code !== 0)) console.log(`\n--- ${r.name} (exit ${r.code})\n${r.output.slice(-4000)}`);
  for (const r of results) {
    const summary = r.output.match(/^Tests:.*$/m);
    if (summary) console.log(`${r.name}: ${summary[0]}`);
  }
  const failed = results.filter(r => r.code !== 0).length;
  console.log(`\n${results.length - failed}/${results.length} code checks passed`);
  if (failed) process.exitCode = 1;
})();
