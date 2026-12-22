import type { Contact, ContactCreateRequest, ContactsListData } from './schema.js';

export type * from './schema.js';
export type ContactInput = ContactCreateRequest & { idempotencyKey?: string };
export type ContactQuery = NonNullable<ContactsListData['query']>;

export class SDKError extends Error {
  readonly idempotencyKey?: string;
}
export class APIError extends SDKError {
  readonly status: number;
  readonly code: string;
  readonly detail?: string;
  readonly retryAfter?: number;
}
export class ConnectionError extends SDKError {}
export class InvalidResponseError extends SDKError {}

export class Client {
  constructor(options?: { apiKey?: string; baseUrl?: string });
  call<T = unknown>(operation: string, input?: Record<string, unknown>, options?: { idempotencyKey?: string }): Promise<T>;
  readonly contacts: {
    upsert(input: ContactInput): Promise<Contact>;
    upsertMany(rows: Iterable<ContactInput>): Promise<Contact[]>;
    list(query?: ContactQuery): Promise<Contact[]>;
    each(query?: ContactQuery): AsyncGenerator<Contact>;
  };
}
