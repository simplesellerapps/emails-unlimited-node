import { Client } from '@simplesellerapps/emails-unlimited';

const client = new Client();
const contact = await client.contacts.upsert({
  email: 'robin@example.org',
  first_name: 'Robin',
  tags: ['trial'],
  properties: {
    plan: 'premium', loyalty_points: 150,
    is_vip: true, renewal_date: '2027-12-01'
  }
});
console.log(contact.id);
