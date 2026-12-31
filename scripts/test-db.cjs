/*
 * Work on the local test database, never on the real one.
 *
 *   node --env-file=.env scripts/test-db.cjs migrate     apply every migration (creates the database when it is missing)
 *   node --env-file=.env scripts/test-db.cjs diff        fail when the database and schema.prisma differ
 *   node --env-file=.env scripts/test-db.cjs draft       print the SQL that would bring the database up to schema.prisma
 *   node --env-file=.env scripts/test-db.cjs seed        create the five test people
 *   node --env-file=.env scripts/test-db.cjs reset       drop and recreate the test database, then migrate
 *
 * The server address and password come from DATABASE_URL. Only the database name is replaced, and the name must
 * start with "ns_afia_test". Nothing from the environment is ever printed.
 */
const { spawnSync } = require('node:child_process');
const { join, resolve } = require('node:path');

const root = resolve(__dirname, '..');
const api = join(root, 'apps', 'api');
const schema = join(root, 'database', 'prisma', 'schema.prisma');
const TEST_PREFIX = 'ns_afia_test';

/** The test database address, built from DATABASE_URL. Throws instead of ever returning a database outside the prefix. */
function testDatabaseUrl(name = process.env.TEST_DATABASE_NAME || TEST_PREFIX) {
  if (!/^ns_afia_test[a-z0-9_]*$/.test(name)) throw new Error(`The test database name must start with "${TEST_PREFIX}" and use only a-z, 0-9 and _.`);
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Start with: node --env-file=.env scripts/test-db.cjs <command>');
  let url;
  try {
    url = new URL(process.env.DATABASE_URL);
  } catch {
    throw new Error('DATABASE_URL is not a valid address.');
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('The test database must be on this computer (localhost).');
  url.pathname = '/' + name;
  return url.toString();
}

function prisma(args, { capture = false } = {}) {
  const cli = require.resolve('prisma/build/index.js', { paths: [api] });
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: api,
    env: { ...process.env, DATABASE_URL: testDatabaseUrl(), PRISMA_HIDE_UPDATE_MESSAGE: '1' },
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
}

function run(command) {
  if (command === 'migrate') return prisma(['migrate', 'deploy', '--schema', schema]).status ?? 1;
  if (command === 'diff') {
    // Exit code 2 means "there is a difference".
    const result = prisma(['migrate', 'diff', '--from-schema-datasource', schema, '--to-schema-datamodel', schema, '--exit-code']);
    if (result.status === 0) console.log('No difference: the test database matches schema.prisma.');
    return result.status ?? 1;
  }
  if (command === 'draft') return prisma(['migrate', 'diff', '--from-schema-datasource', schema, '--to-schema-datamodel', schema, '--script']).status ?? 1;
  if (command === 'seed') {
    const result = spawnSync(process.execPath, [join(root, 'database', 'seeds', 'test-people.cjs')], {
      cwd: api,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
      stdio: 'inherit',
    });
    return result.status ?? 1;
  }
  if (command === 'reset') {
    const result = spawnSync(process.execPath, [join(root, 'database', 'seeds', 'test-people.cjs'), '--drop-database'], {
      cwd: api,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl(), TEST_ADMIN_DATABASE_URL: testDatabaseUrl().replace(/\/ns_afia_test[a-z0-9_]*(\?|$)/, '/postgres$1') },
      stdio: 'inherit',
    });
    if (result.status !== 0) return result.status ?? 1;
    return run('migrate');
  }
  console.error('Usage: node --env-file=.env scripts/test-db.cjs migrate | diff | draft | seed | reset');
  return 1;
}

module.exports = { testDatabaseUrl, TEST_PREFIX };

if (require.main === module) {
  try {
    process.exitCode = run(process.argv[2]);
  } catch (error) {
    // Only the message: a stack or the environment could carry the address.
    console.error(error instanceof Error ? error.message : 'The command failed.');
    process.exitCode = 1;
  }
}
