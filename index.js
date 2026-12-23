import { routes, version } from './routes.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export class SDKError extends Error {
  constructor(message, key, cause) {
    super(message, { cause });
    this.name = this.constructor.name;
    this.idempotencyKey = key;
  }
}

export class APIError extends SDKError {
  constructor(status, problem, key, retryAfter) {
    super('Emailing Unlimited returned HTTP ' + status, key);
    this.status = status;
    this.code = problem?.code || 'http_error';
    this.detail = problem?.detail;
    this.retryAfter = retryAfter;
  }
}

export class ConnectionError extends SDKError {}
export class InvalidResponseError extends SDKError {}

function header(value) {
  if (typeof value !== 'string' || !/^[!-~]+$/.test(value)) {
    throw new TypeError('Provide a key without whitespace or control characters');
  }
  return value;
}

function retryAfter(value) {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const time = Date.parse(value);
  return Number.isFinite(time) ? Math.max(0, (time - Date.now()) / 1000) : undefined;
}

export class Client {
  #key;
  #origin;

  constructor({ apiKey = globalThis.process?.env?.PLATFORM_API_KEY,
                baseUrl = globalThis.process?.env?.PLATFORM_API_BASE_URL ?? 'https://emailingunlimited.com' } = {}) {
    this.#key = header(apiKey);
    const url = new URL(baseUrl);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!local && url.protocol !== 'https:') || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new TypeError('Expected an HTTPS origin or loopback HTTP origin');
    }
    this.#origin = url.origin;
    this.contacts = new Contacts(this);
  }

  async call(operation, input = {}, { idempotencyKey } = {}) {
    if (!routes.has(operation)) throw new TypeError('Unknown API operation');
    const [method, template] = routes.get(operation);
    const fields = { ...input };
    const path = template.replace('{id}', () => {
      const id = fields.id;
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) throw new TypeError('Invalid or missing id');
      delete fields.id;
      return id;
    });
    const url = new URL(path, this.#origin);
    const runtime = globalThis.process?.version ?? 'fetch';
    const headers = {
      'Authorization': 'Bearer ' + this.#key,
      'Api-Version': version,
      'User-Agent': 'platform-node/0.2.0 (JavaScript ' + runtime + ')',
      'Accept': 'application/json, application/problem+json'
    };
    let body, key;
    if (method === 'POST') {
      key = idempotencyKey === undefined ? crypto.randomUUID() : header(idempotencyKey);
      headers['Idempotency-Key'] = key;
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(fields);
    } else {
      for (const [name, value] of Object.entries(fields)) {
        if (value != null) url.searchParams.set(name, String(value));
      }
    }

    for (let attempt = 0; ; attempt++) {
      let response, raw;
      try {
        response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(30000), redirect: 'manual' });
        raw = await response.text();
      } catch (cause) {
        if (attempt === 2) throw new ConnectionError('Connection failed', key, cause);
        await sleep(500 * 2 ** attempt);
        continue;
      }
      let payload;
      try { payload = JSON.parse(raw); } catch { /* Gateways may return HTML. */ }
      if (response.ok) {
        if (payload?.ok !== true || payload.operation !== operation || !Object.hasOwn(payload, 'data')) {
          throw new InvalidResponseError('Unexpected API response', key);
        }
        if (operation === 'contacts.create' && fields.properties !== undefined) {
          const props = payload.data?.properties;
          if (!props || typeof props !== 'object' || Array.isArray(props)) {
            throw new InvalidResponseError('Server did not return contact properties', key);
          }
        }
        return payload.data;
      }
      const delay = retryAfter(response.headers.get('retry-after'));
      if (attempt === 2 || (response.status !== 429 && response.status < 500) || delay > 30) {
        throw new APIError(response.status, payload, key, delay);
      }
      await sleep((delay ?? 0.5 * 2 ** attempt) * 1000);
    }
  }
}

class Contacts {
  constructor(client) { this.client = client; }

  upsert({ idempotencyKey, ...fields }) {
    return this.client.call('contacts.create', fields, { idempotencyKey });
  }

  async upsertMany(rows) {
    const results = [];
    for (const row of rows) results.push(await this.upsert(row));
    return results;
  }

  async list({ page = 1, limit = 50, ...filters } = {}) {
    if (!Number.isInteger(page) || page < 1 || page > 1000000 || !Number.isInteger(limit) || limit < 1 || limit > 250) {
      throw new RangeError('Invalid page or limit');
    }
    const rows = await this.client.call('contacts.list', { ...filters, page, limit });
    if (!Array.isArray(rows)) throw new InvalidResponseError('Expected an array of contacts');
    return rows;
  }

  async *each({ page = 1, limit = 50, ...filters } = {}) {
    for (;;) {
      const rows = await this.list({ ...filters, page, limit });
      yield* rows;
      if (rows.length < limit) return;
      page++;
    }
  }
}
