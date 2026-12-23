import { Client, type Contact } from '@simplesellerapps/emails-unlimited';
const client = new Client({ apiKey: "sk_test_example", baseUrl: "http://127.0.0.1:18444" });
const row: Contact = await client.contacts.upsert({ email: "robin@example.org", tags: ["trial"],
  properties: { plan: null, is_vip: false, interests: ["art", "music"], profile: { count: 0 } } });
const vip: unknown = row.properties?.is_vip;
// @ts-expect-error properties is a map, not a scalar
await client.contacts.upsert({ email: "robin@example.org", properties: true });
for await (const contact of client.contacts.each({ filter: "sendable" })) console.log(contact.id);
// @ts-expect-error an email address is required
await client.contacts.upsert({ first_name: "Robin" });
