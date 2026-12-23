import assert from 'node:assert/strict';
import { Client, APIError, InvalidResponseError } from '@simplesellerapps/emails-unlimited';

const client = new Client({ apiKey: 'sk_test_example', baseUrl: 'http://127.0.0.1:18444' });
const rows = await client.contacts.upsertMany([
  { email: 'retry@example.org', idempotencyKey: 'job-1',
    properties: { plan: null, is_vip: false, interests: ['art', 'music'], profile: { count: 0 } } },
  { email: 'second@example.org' }
]);
assert.deepEqual(rows.map(row => row.id), ['ct_retry', 'ct_second']);
assert.equal(rows[0].properties.is_vip, false);
const ids = [];
for await (const row of client.contacts.each({ tag: 'trial & vip', limit: 1 })) ids.push(row.id);
assert.deepEqual(ids, ['ct_1']);
assert.equal((await client.call('campaigns.get', { id: 'cmp_42' })).id, 'cmp_42');
await assert.rejects(client.contacts.upsert({ email: 'invalid' }), err =>
  err instanceof APIError && err.status === 422 && err.code === 'validation_failed' && !!err.idempotencyKey);
await assert.rejects(client.contacts.upsert({ email: 'legacy@example.org', properties: { plan: 'trial' } }), err =>
  err instanceof InvalidResponseError && !!err.idempotencyKey);
