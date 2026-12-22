import { Client } from '@simplesellerapps/emails-unlimited';

const client = new Client();
const contact = await client.contacts.upsert({
  email: 'robin@example.org',
  first_name: 'Robin',
  tags: ['trial']
});
console.log(contact.id);
