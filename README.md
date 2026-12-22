# Emailing Unlimited for JavaScript / TypeScript

Sync contacts and call the Emailing Unlimited REST API from your server. Requires Node.js 22+. This SDK uses API version `2026-12-01`.

## Install

Use an ES module on your server. TypeScript declarations are included.

```sh
npm install https://github.com/simplesellerapps/emails-unlimited-node/archive/refs/tags/v0.1.0.tar.gz
```

## Sync one contact

In **Email API & MCP → API Keys**, ask an owner or admin to create a **Secret Key**. Use a sandbox key (`sk_test_`) for your first run. Set `PLATFORM_API_KEY` in the server environment. Keep it out of source control, logs and client-side applications.

The default origin is `https://emailingunlimited.com`. Set `PLATFORM_API_BASE_URL` to the trusted HTTPS origin of your deployment without `/v1` to override it. Plain HTTP is limited to loopback.

Run the [example](examples/upsert.mjs) with `contacts:write` access.

```js
import { Client } from '@simplesellerapps/emails-unlimited';

const client = new Client();
const contact = await client.contacts.upsert({
  email: 'robin@example.org',
  first_name: 'Robin',
  tags: ['trial']
});
console.log(contact.id);
```

Find the address in **All Contacts** in the same workspace. The operation updates by normalized email. It does not send an email. Omit the consent field for routine syncs. New profiles start without marketing consent and existing consent stays unchanged on the matching API release. Verify this in your sandbox before syncing to an older deployment. Set `email_consent_status` to `subscribed` only with verified permission. Always check the returned consent, suppression and sendability fields. A nonempty tags array replaces existing tags.

## Sync several contacts and read results

Use these examples with the client above. Reading contacts requires `contacts:read`. The final example uses the generic operation method with `campaigns:read`. The dashboard's **API Overview** lists the operations and the [OpenAPI schema](https://emailingunlimited.com/v1/openapi.json) describes their fields.

```js
const rows = await client.contacts.upsertMany([
  { email: 'robin@example.org', country: 'CA', idempotencyKey: 'signup-104' },
  { email: 'kai@example.org', first_name: 'Kai', idempotencyKey: 'signup-105' }
]);
for await (const person of client.contacts.each({ tag: 'trial' })) {
  console.log(person.id);
}
const campaigns = await client.call('campaigns.list');
```

Small batches run in order, one request per contact. Processing stops on the first error. Previous writes remain saved. Use a unique key for each change and reuse it with the identical row when resuming within 24 hours. Use **Imports & Migration** for large lists.

The iterator fetches one page at a time. Available filters are `tag`, `filter`, `q`, `page` and `limit` (1–250). Concurrent updates may move entries between pages.

## Handle errors

Use `contacts.list({ q: "robin", limit: 25 })` to read one page. The module exports `APIError` with `status`, `code`, `detail`, `retryAfter` and `idempotencyKey`. Connection and response errors extend `SDKError`. TypeScript users can import `Contact`, `ContactInput` and `ContactQuery` as types.

The client generates a key for each write by default. It retries transient network failures, 429 and 5xx responses up to twice using the original key and payload. A `Retry-After` longer than 30 seconds returns control to your job. Check credentials and scopes for 401/403, the original request for 409 and the input for 422. Error details may contain personal information.

[MIT license](LICENSE)
