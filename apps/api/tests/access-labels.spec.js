// Every API route must say who may call it. A route with no label is refused, so a forgotten label closes a route.
// Mocks only: no database, no network.
require('reflect-metadata');
const fs = require('node:fs');
const path = require('node:path');
const { Controller, Get, UseGuards } = require('@nestjs/common');
const { PATH_METADATA, METHOD_METADATA } = require('@nestjs/common/constants');
const { APP_GUARD, Reflector } = require('@nestjs/core');
const { Test } = require('@nestjs/testing');
const { AccessLabelGuard, Public, SignedIn } = require('../src/modules/auth/access-label.guard');
const { JwtAuthGuard } = require('../src/modules/auth/jwt-auth.guard');
const { Roles, RolesGuard } = require('../src/modules/auth/roles.guard');

// A controller written without TypeScript decorators: each decorator is applied by hand.
class ProbeController {
  forgotten() { return { reached: 'forgotten' }; }
  open() { return { reached: 'open' }; }
  member() { return { reached: 'member' }; }
  admin() { return { reached: 'admin' }; }
  rolesWithoutGuards() { return { reached: 'rolesWithoutGuards' }; }
  both() { return { reached: 'both' }; }
  emptyRoles() { return { reached: 'emptyRoles' }; }
}
const label = (name, ...decorators) => {
  const descriptor = Object.getOwnPropertyDescriptor(ProbeController.prototype, name);
  for (const decorator of [Get(name), ...decorators]) decorator(ProbeController.prototype, name, descriptor);
};
label('forgotten');
label('open', Public());
label('member', SignedIn());
label('admin', UseGuards(JwtAuthGuard, RolesGuard), Roles(['ADMIN', 'SUPERADMIN']));
label('rolesWithoutGuards', Roles(['USER', 'ADMIN', 'SUPERADMIN']));
label('both', Public(), SignedIn());
label('emptyRoles', UseGuards(JwtAuthGuard, RolesGuard), Roles([]));
Controller('probe')(ProbeController);

let app, base;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [ProbeController],
    providers: [{ provide: APP_GUARD, useClass: AccessLabelGuard }],
  })
    // Stands in for the sign-in check: the header names the role, and no header means not signed in.
    .overrideGuard(JwtAuthGuard).useValue({ canActivate: context => {
      const request = context.switchToHttp().getRequest();
      if (!request.headers['x-test-role']) return false;
      request.user = { id: 'someone', role: request.headers['x-test-role'] };
      return true;
    } })
    .compile();
  app = module.createNestApplication({ logger: false });
  await app.listen(0, '127.0.0.1');
  base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
});
afterAll(async () => { await app?.close(); });

const call = async (route, role) => {
  const response = await fetch(base + '/probe/' + route, { headers: role ? { 'x-test-role': role } : {} });
  return { status: response.status, text: await response.text() };
};

test('a route without a label is refused for everyone, signed in or not', async () => {
  for (const role of [undefined, 'USER', 'ADMIN', 'SUPERADMIN']) {
    const answer = await call('forgotten', role);
    expect(answer.status).toBe(403);
    expect(answer.text).not.toContain('reached');
  }
});

test('a public route is open, and a signed-in route needs a signed-in person', async () => {
  expect((await call('open')).status).toBe(200);
  expect((await call('member')).status).toBe(403);
  for (const role of ['USER', 'ADMIN', 'SUPERADMIN']) expect((await call('member', role)).status).toBe(200);
  // A role that the route does not name is refused, and the answer does not say which roles it needs.
  expect((await call('member', 'GUEST')).status).toBe(403);
});

test('an admin route refuses a member, and its answer names no role', async () => {
  const member = await call('admin', 'USER');
  expect(member.status).toBe(403);
  expect(member.text).not.toMatch(/ADMIN|SUPERADMIN|USER/);
  expect((await call('admin', 'ADMIN')).status).toBe(200);
  expect((await call('admin')).status).toBe(403);
});

test('a label that cannot be enforced is refused: roles without the guards, both labels, or an empty list of roles', async () => {
  for (const route of ['rolesWithoutGuards', 'both', 'emptyRoles']) {
    for (const role of [undefined, 'USER', 'SUPERADMIN']) expect({ route, role, status: (await call(route, role)).status }).toEqual({ route, role, status: 403 });
  }
});

test('every route of the real API carries a label that the guard accepts', () => {
  const found = [];
  const walk = folder => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.controller.ts')) found.push(full);
    }
  };
  walk(path.join(__dirname, '..', 'src'));
  expect(found.length).toBeGreaterThanOrEqual(9);

  const guard = new AccessLabelGuard(new Reflector());
  guard.logger = { error: () => {} };
  const routes = [];
  const refused = [];
  for (const file of found) {
    for (const controller of Object.values(require(file))) {
      if (typeof controller !== 'function' || Reflect.getMetadata(PATH_METADATA, controller) === undefined) continue;
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = controller.prototype[name];
        if (typeof handler !== 'function' || Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
        const route = controller.name + '.' + name;
        routes.push(route);
        try { guard.canActivate({ getType: () => 'http', getHandler: () => handler, getClass: () => controller }); }
        catch { refused.push(route); }
      }
    }
  }
  expect(routes.length).toBeGreaterThanOrEqual(50);
  expect(refused).toEqual([]);
});

test('the guard is switched on for the whole API', () => {
  const appModule = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.module.ts'), 'utf8');
  expect(appModule).toMatch(/provide:\s*APP_GUARD,\s*useClass:\s*AccessLabelGuard/);
});
