const http = require('node:http');
const axios = require('axios');
const { HttpService } = require('@nestjs/axios');
const { IntelligenceService, MEMO_PROMPT_VERSION } = require('../src/modules/market/intelligence.service');

const accounts = { dataSource: 'Annual report 2026', lastUpdated: new Date('2026-09-30'), totalAssets: 2.5e9, peRatio: 12.5, roe: 0.18 };
const good = {
  executiveSummary: 'Total assets are PKR 2.50 billion.', supportingEvidence: 'Return on equity is 18%.',
  weakeningEvidence: 'Free cash flow is not available.', nextChecks: 'Read the 2026 annual report.',
  riskFactors: 'The company holds its assets in one place.', valuationSummary: 'Price to earnings is 12.50.',
};

// A real HTTP server stands in for Google, so the request itself is tested and nothing leaves this computer.
let server, reply, requests;
beforeEach(async () => {
  requests = [];
  reply = { body: good };
  server = http.createServer((request, response) => {
    let body = '';
    request.on('data', chunk => (body += chunk)).on('end', () => {
      requests.push({ url: request.url, headers: request.headers, body: JSON.parse(body) });
      if (reply.hang) return;
      response.writeHead(reply.status ?? 200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true },
        { text: typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body) }] } }] }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
});
afterEach(() => { jest.restoreAllMocks(); server.closeAllConnections(); server.close(); });

function service({ fundamentals = accounts, env = { GEMINI_API_KEY: 'test-key-marker' }, saved = null, company = {} } = {}) {
  const client = axios.create();
  client.interceptors.request.use(config => {
    const original = new URL(config.url);
    expect(original.origin).toBe('https://generativelanguage.googleapis.com');
    config.url = `http://127.0.0.1:${server.address().port}${original.pathname}${original.search}`;
    return config;
  });
  const prisma = {
    company: { findUnique: async () => company && { id: 'c1', symbol: 'TEST', name: 'Test Limited', sector: 'Cement', shariah: null, fundamentals } },
    aIMemo: { findFirst: jest.fn().mockResolvedValue(saved), create: jest.fn(async ({ data }) => ({ id: 'm1', generatedAt: new Date(), ...data })) },
  };
  return { memo: new IntelligenceService({ get: key => env[key] }, prisma, new HttpService(client)), prisma };
}

test('writes a memo from sourced accounts, with the key in a header and never in the address', async () => {
  const { memo, prisma } = service();
  const result = await memo.getMemoOrGenerate('TEST');
  expect(result).toMatchObject({ status: 'AVAILABLE', symbol: 'TEST', ...good, generatedBy: 'gemini-3.8-flash', promptVersion: MEMO_PROMPT_VERSION });
  expect(requests).toHaveLength(1);
  expect(requests[0].url).toBe('/v1beta/models/gemini-3.8-flash:generateContent');
  expect(requests[0].headers['x-goog-api-key']).toBe('test-key-marker');
  expect(JSON.stringify(requests[0].body)).not.toContain('test-key-marker');
  expect(prisma.aIMemo.create.mock.calls[0][0].data).not.toHaveProperty('recommendation');
});

test('GEMINI_MODEL chooses the model', async () => {
  const { memo } = service({ env: { GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.6-flash' } });
  expect(await memo.getMemoOrGenerate('TEST')).toMatchObject({ generatedBy: 'gemini-3.6-flash' });
  expect(requests[0].url).toBe('/v1beta/models/gemini-3.6-flash:generateContent');
});

test('gives up after the time limit and says the memo is unavailable', async () => {
  const real = AbortSignal.timeout.bind(AbortSignal);
  const limit = jest.spyOn(AbortSignal, 'timeout').mockImplementation(() => real(100));
  reply = { hang: true };
  const { memo, prisma } = service();
  await expect(memo.getMemoOrGenerate('TEST')).resolves.toEqual({ status: 'UNAVAILABLE', symbol: 'TEST', reason: 'PROVIDER_FAILED' });
  expect(limit).toHaveBeenCalledWith(8000);
  expect(prisma.aIMemo.create).not.toHaveBeenCalled();
});

test.each([
  ['a provider error', { status: 500, body: good }, 'PROVIDER_FAILED'],
  ['text that is not JSON', { body: 'Sorry, no.' }, 'OUTPUT_REJECTED'],
  ['a missing section', { body: { ...good, nextChecks: '' } }, 'OUTPUT_REJECTED'],
  ['a signal', { body: { ...good, executiveSummary: 'Signal: BUY.' } }, 'OUTPUT_REJECTED'],
  ['advice to buy', { body: { ...good, nextChecks: 'You should consider buying the share.' } }, 'OUTPUT_REJECTED'],
  ['a stop loss', { body: { ...good, riskFactors: 'Set a stop-loss.' } }, 'OUTPUT_REJECTED'],
  ['a fair value', { body: { ...good, valuationSummary: 'Its fair value is higher.' } }, 'OUTPUT_REJECTED'],
  ['a figure that was not supplied', { body: { ...good, supportingEvidence: 'Revenue grew 22%.' } }, 'OUTPUT_REJECTED'],
])('stores nothing and shows no memo after %s', async (_label, answer, reason) => {
  reply = answer;
  const { memo, prisma } = service();
  await expect(memo.getMemoOrGenerate('TEST')).resolves.toEqual({ status: 'UNAVAILABLE', symbol: 'TEST', reason });
  expect(prisma.aIMemo.create).not.toHaveBeenCalled();
});

test.each([
  ['no accounts', { fundamentals: null }, 'INSUFFICIENT_EVIDENCE'],
  ['accounts without a source', { fundamentals: { ...accounts, dataSource: null } }, 'INSUFFICIENT_EVIDENCE'],
  ['synthetic accounts', { fundamentals: { ...accounts, dataSource: 'synthetic fixture' } }, 'INSUFFICIENT_EVIDENCE'],
  ['no key', { env: {} }, 'NOT_CONFIGURED'],
])('does not contact Gemini with %s', async (_label, setup, reason) => {
  await expect(service(setup).memo.getMemoOrGenerate('TEST')).resolves.toEqual({ status: 'UNAVAILABLE', symbol: 'TEST', reason });
  expect(requests).toHaveLength(0);
});

test('serves only memos saved under the current prompt version', async () => {
  const { memo, prisma } = service({ saved: { id: 'old', ...good } });
  await expect(memo.getMemoOrGenerate('TEST')).resolves.toMatchObject({ status: 'AVAILABLE', id: 'old' });
  expect(prisma.aIMemo.findFirst.mock.calls[0][0].where).toMatchObject({ promptVersion: MEMO_PROMPT_VERSION });
  expect(requests).toHaveLength(0);
});

test('an unknown symbol is a 404', async () => {
  await expect(service({ company: null }).memo.getMemoOrGenerate('NOPE')).rejects.toMatchObject({ status: 404 });
});
