/*
 * Five test people for the local test database: Free, Investor, Investor whose plan has ended, admin and super admin.
 * Run it through the helper, which points DATABASE_URL at the test database:
 *
 *   node --env-file=.env scripts/test-db.cjs seed
 *
 * It refuses any database whose name does not start with "ns_afia_test". The people use example.com addresses,
 * which can never receive mail. One random password is made for each run and written to update/day/TEST_SIGN_IN.txt,
 * a folder that is never committed. Nothing secret is printed.
 */
const { randomBytes } = require('node:crypto');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const root = resolve(__dirname, '..', '..');
const fromApi = name => require(require.resolve(name, { paths: [join(root, 'apps', 'api')] }));
const { PrismaClient } = fromApi('@prisma/client');
const bcrypt = fromApi('bcrypt');

const TEST_NAME = /^ns_afia_test[a-z0-9_]*$/;
const DAY = 24 * 60 * 60 * 1000;

const PEOPLE = [
  { email: 'free.test@example.com', name: 'Test Free', role: 'USER', tier: 'FREE', plan: null },
  { email: 'investor.test@example.com', name: 'Test Investor', role: 'USER', tier: 'PRO', plan: { tier: 'PRO', endDate: null } },
  { email: 'ended.test@example.com', name: 'Test Ended Plan', role: 'USER', tier: 'PRO', plan: { tier: 'PRO', endDate: new Date(Date.now() - 10 * DAY) } },
  { email: 'admin.test@example.com', name: 'Test Admin', role: 'ADMIN', tier: 'FREE', plan: null },
  { email: 'owner.test@example.com', name: 'Test Super Admin', role: 'SUPERADMIN', tier: 'FREE', plan: null },
];

function databaseName() {
  const name = decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1));
  if (!TEST_NAME.test(name)) throw new Error('Refused: the database name does not start with "ns_afia_test".');
  return name;
}

async function dropDatabase() {
  const name = databaseName();
  const admin = new PrismaClient({ datasources: { db: { url: process.env.TEST_ADMIN_DATABASE_URL } } });
  try {
    // The name passed the pattern above, so it can be written into the statement.
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    console.log(`Dropped ${name}.`);
  } finally {
    await admin.$disconnect();
  }
}

async function seed() {
  databaseName();
  const prisma = new PrismaClient();
  try {
    // Asked of the server itself, in case the address and the real database ever differ.
    const [{ name }] = await prisma.$queryRaw`SELECT current_database() AS name`;
    if (!TEST_NAME.test(name)) throw new Error('Refused: the connected database is not a test database.');

    // The password of the last run is kept, so a running test session is not cut off. --new-password makes a new one.
    const file = join(root, 'update', 'day', 'TEST_SIGN_IN.txt');
    const earlier = !process.argv.includes('--new-password') && existsSync(file) ? /^Password for all five: (\S+)$/m.exec(readFileSync(file, 'utf8'))?.[1] : null;
    const password = earlier ?? randomBytes(9).toString('base64url') + 'a1';
    const hash = await bcrypt.hash(password, 10);
    const now = new Date();
    for (const person of PEOPLE) {
      const user = await prisma.user.upsert({
        where: { email: person.email },
        update: { name: person.name, role: person.role, tier: person.tier, password: hash },
        create: { email: person.email, name: person.name, role: person.role, tier: person.tier, password: hash },
      });
      await prisma.authProfile.upsert({
        where: { userId: user.id },
        update: { emailVerifiedAt: now, onboardingCompletedAt: now, pendingPassword: null },
        create: { userId: user.id, emailVerifiedAt: now, termsAcceptedAt: now, onboardingCompletedAt: now },
      });
      if (person.plan) {
        await prisma.subscription.upsert({
          where: { userId: user.id },
          update: { tier: person.plan.tier, endDate: person.plan.endDate },
          create: { userId: user.id, tier: person.plan.tier, endDate: person.plan.endDate },
        });
      } else {
        await prisma.subscription.deleteMany({ where: { userId: user.id } });
      }
      // The person whose plan ended wrote one note while the plan was active. It must stay readable and deletable.
      if (person.plan?.endDate && !(await prisma.note.count({ where: { userId: user.id } }))) {
        await prisma.note.create({ data: { userId: user.id, title: 'Written before the plan ended', body: 'Test note. It can still be read, downloaded and deleted.', symbol: null } });
      }
    }

    mkdirSync(join(root, 'update', 'day'), { recursive: true });
    writeFileSync(file, [
      'Test people for the local test database (ns_afia_test). Not real accounts. Made on ' + now.toISOString(),
      '',
      'Password for all five: ' + password,
      '',
      ...PEOPLE.map(person => `${person.email}  (${person.name}: role ${person.role}, plan ${person.tier}${person.plan?.endDate ? ', ended' : ''})`),
      '',
      'The password stays the same when the seed runs again. Add --new-password to the seed command for a new one.',
    ].join('\n'), { mode: 0o600 });
    console.log(`Seeded ${PEOPLE.length} test people in ${name}. Sign-in details: update/day/TEST_SIGN_IN.txt`);
  } finally {
    await prisma.$disconnect();
  }
}

(process.argv.includes('--drop-database') ? dropDatabase() : seed()).catch(error => {
  // The message only. A full error could carry the connection address.
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'The seed failed.');
  process.exitCode = 1;
});
