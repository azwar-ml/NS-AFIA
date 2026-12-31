/*
 * Starts the website and the API against the local test database, with safe settings. Use scripts/start-test.ps1.
 *
 * - Database: ns_afia_test only (see scripts/test-db.cjs). The real database is never opened.
 * - Secrets: new random ones for this run, kept in memory.
 * - Email: written to a folder as files, never sent. Scrapers, AI calls and outside services are off.
 * - Prices: invented example companies from the test fixture, unless --real-prices is given.
 */
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { testDatabaseUrl } = require('./test-db.cjs');

const root = resolve(__dirname, '..');
const api = join(root, 'apps', 'api');
const web = join(root, 'apps', 'web');
const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};
const port = (name, fallback) => {
  const value = Number(option(name, fallback));
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error(`${name} must be a port number.`);
  return value;
};

function main() {
  const apiPort = port('--api-port', 8110);
  const webPort = port('--web-port', 3110);
  const fixturePort = port('--fixture-port', 3297);
  const realPrices = process.argv.includes('--real-prices');
  const built = process.argv.includes('--built');
  const outbox = resolve(option('--outbox', join(root, 'update', 'day', 'outbox')));
  mkdirSync(outbox, { recursive: true });
  const webUrl = `http://localhost:${webPort}`;
  const apiUrl = `http://localhost:${apiPort}`;

  // Only what the two programs need. The rest of the owner's settings (keys for AI, news and so on) is left out on purpose.
  const base = { PATH: process.env.PATH, Path: process.env.Path, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP,
    USERPROFILE: process.env.USERPROFILE, APPDATA: process.env.APPDATA, LOCALAPPDATA: process.env.LOCALAPPDATA, HOME: process.env.HOME, COMSPEC: process.env.COMSPEC, PATHEXT: process.env.PATHEXT };
  const apiEnv = {
    ...base,
    NODE_ENV: 'development',
    NS_AFIA_IGNORE_ENV_FILES: 'true',
    NS_AFIA_DISABLE_EXTERNAL_PROVIDERS: 'true',
    DATABASE_URL: testDatabaseUrl(),
    JWT_SECRET: randomBytes(48).toString('base64url'),
    AUTH_CHALLENGE_SECRET: randomBytes(48).toString('base64url'),
    AUTH_V2_ENABLED: 'true',
    AUTH_MAIL_MODE: 'outbox',
    AUTH_MAIL_OUTBOX: outbox,
    API_PORT: String(apiPort),
    WEB_URL: webUrl,
    API_URL: apiUrl,
    TRUST_PROXY_HOPS: '1',
    ENABLE_SCRAPER: 'false',
    ENABLE_ML_TRAINING: 'false',
    ENABLE_GEMINI_MEMOS: 'false',
    ENABLE_SHARIAH_AUDIT: 'false',
    ...(process.env.ACCESS_TOKEN_SECONDS_FOR_TESTS ? { ACCESS_TOKEN_SECONDS_FOR_TESTS: process.env.ACCESS_TOKEN_SECONDS_FOR_TESTS } : {}),
  };
  const webEnv = {
    ...base,
    NODE_ENV: built ? 'production' : 'development',
    PORT: String(webPort),
    NEXT_PUBLIC_API_URL: '/api',
    API_ORIGIN: apiUrl,
    NEXT_TELEMETRY_DISABLED: '1',
    NEXT_DIST_DIR: built ? '.next' : '.next-test',
    ...(realPrices ? {} : { PSX_KSE100_URL: `http://127.0.0.1:${fixturePort}/kse100` }),
  };

  const children = [];
  const start = (name, cwd, script, args, env) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, env, stdio: 'inherit' });
    child.on('exit', code => {
      if (stopping) return;
      console.error(`${name} stopped (code ${code}). Stopping the others.`);
      stop(code ?? 1);
    });
    children.push(child);
  };
  let stopping = false;
  const stop = code => {
    stopping = true;
    for (const child of children) if (!child.killed) child.kill();
    process.exitCode = code;
  };
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));

  if (!realPrices) {
    start('Price stand-in', web, join(web, 'tests', 'e2e', 'fixtures', 'psx-fixture-server.js'), [], { ...base, PSX_FIXTURE_PORT: String(fixturePort) });
  }
  const nest = require.resolve('@nestjs/cli/bin/nest.js', { paths: [api] });
  const next = require.resolve('next/dist/bin/next', { paths: [web] });
  start('API', api, nest, ['start', '--sourceRoot', '.'], apiEnv);
  start('Website', web, next, built ? ['start', '--hostname', '127.0.0.1', '--port', String(webPort)] : ['dev', '--hostname', '127.0.0.1', '--port', String(webPort)], webEnv);

  console.log(`Test version: website ${webUrl}   API ${apiUrl}   database ns_afia_test`);
  console.log(`Emails are written as files to: ${outbox}`);
  console.log(realPrices ? 'Prices: read from PSX.' : 'Prices: invented example companies (test data).');
  console.log('Press Ctrl+C to stop.');
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Could not start.');
  process.exitCode = 1;
}
