/** An expected refusal. `code` is translated by the screen, `status` is the HTTP status. */
export class PosError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function check(ok, code = 'invalid_input', status = 400) {
  if (!ok) throw new PosError(code, status);
}

export const isId = (v) => Number.isSafeInteger(v) && v > 0;
export const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
