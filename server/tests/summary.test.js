import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import supertest from 'supertest';
import mongoose from 'mongoose';

let mongod;
let request;

const NOTES = 'Standup: Priya said the login bug is still open, she will look into it '
  + 'today. Sam asked about the API rate limit but no one had an answer. Reminder: retro '
  + 'is on Friday.';

before(async () => {
  mongod = await MongoMemoryServer.create();

  // env.js validates process.env on import and freezes it, so every
  // required var must be set BEFORE app.js (and its transitive imports)
  // are loaded for the first time.
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongod.getUri();
  process.env.LLM_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'test-key-not-real';
  process.env.GEMINI_MODEL = 'gemini-2.5-flash';
  process.env.RATE_LIMIT_MAX = '1000';

  // Mock the LLM layer so tests never hit the real Gemini API.
  mock.module(new URL('../src/services/llm/index.js', import.meta.url).href, {
    namedExports: {
      getProvider: () => ({
        summarize: async () => ({
          summary: 'The team discussed an open login bug and an unanswered rate-limit question.',
          keyDecisions: [],
          actionItems: [
            { task: 'Investigate the login bug', owner: 'Priya', dueDate: 'today', priority: 'high' },
          ],
          meta: { model: 'mock', latencyMs: 1, inputTokens: 1, outputTokens: 1 },
        }),
      }),
    },
  });

  const { createApp } = await import('../src/app.js');
  const { connectDb } = await import('../src/config/db.js');
  await connectDb({ retries: 1 });
  request = supertest(createApp());
});

after(async () => {
  await mongoose.connection.close();
  await mongod.stop();
});

function withDevice(req) {
  return req.set('x-device-id', randomUUID());
}

test('POST /api/summaries creates a summary (happy path, LLM mocked)', async () => {
  const res = await withDevice(request.post('/api/summaries')).send({ rawNotes: NOTES });
  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.summary.length > 0, true);
  assert.deepEqual(res.body.data.keyDecisions, []);
  assert.equal(res.body.data.actionItems[0].owner, 'Priya');
});

test('POST /api/summaries rejects notes under 50 chars with NOTES_TOO_SHORT', async () => {
  const res = await withDevice(request.post('/api/summaries')).send({ rawNotes: 'too short' });
  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, 'NOTES_TOO_SHORT');
});

test('POST /api/summaries without x-device-id returns 400', async () => {
  const res = await request.post('/api/summaries').send({ rawNotes: NOTES });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'DEVICE_ID_REQUIRED');
});

test('GET /api/summaries paginates results', async () => {
  const device = randomUUID();
  for (let i = 0; i < 3; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await request.post('/api/summaries').set('x-device-id', device).send({ rawNotes: NOTES });
  }
  const res = await request.get('/api/summaries?page=1&limit=2').set('x-device-id', device);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 2);
  assert.equal(res.body.pagination.total, 3);
  assert.equal(res.body.pagination.totalPages, 2);
});

test('summaries are isolated per device', async () => {
  const deviceA = randomUUID();
  const deviceB = randomUUID();
  await request.post('/api/summaries').set('x-device-id', deviceA).send({ rawNotes: NOTES });

  const resB = await request.get('/api/summaries').set('x-device-id', deviceB);
  assert.equal(resB.body.data.length, 0);

  const resA = await request.get('/api/summaries').set('x-device-id', deviceA);
  assert.equal(resA.body.data.length >= 1, true);
});

test('DELETE /api/summaries/:id removes it, then 404s on re-fetch', async () => {
  const device = randomUUID();
  const created = await request.post('/api/summaries').set('x-device-id', device).send({ rawNotes: NOTES });
  const id = created.body.data.id;

  const del = await request.delete(`/api/summaries/${id}`).set('x-device-id', device);
  assert.equal(del.status, 204);

  const refetch = await request.get(`/api/summaries/${id}`).set('x-device-id', device);
  assert.equal(refetch.status, 404);
  assert.equal(refetch.body.error.code, 'SUMMARY_NOT_FOUND');
});

test('a summary is not visible to a different device (404, not leaked)', async () => {
  const owner = randomUUID();
  const stranger = randomUUID();
  const created = await request.post('/api/summaries').set('x-device-id', owner).send({ rawNotes: NOTES });
  const id = created.body.data.id;

  const res = await request.get(`/api/summaries/${id}`).set('x-device-id', stranger);
  assert.equal(res.status, 404);
});
