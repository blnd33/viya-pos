export class ApiError extends Error {
  constructor(code, unsure = false) {
    super(code);
    this.code = code;
    /** True when the server may or may not have saved the change. */
    this.unsure = unsure;
  }
}

let onSignedOut = () => {};
export const whenSignedOut = (fn) => { onSignedOut = fn; };

async function call(method, path, body) {
  let res;
  let data;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    data = await res.json();
  } catch {
    throw new ApiError('offline', true);
  }
  if (res.ok) return data;
  if (res.status === 401 && data.error === 'signed_out') onSignedOut();
  throw new ApiError(data.error ?? 'server_error', res.status >= 500);
}

export const api = {
  get: (p) => call('GET', p),
  post: (p, b = {}) => call('POST', p, b),
  put: (p, b) => call('PUT', p, b),
  del: (p) => call('DELETE', p),
};

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
