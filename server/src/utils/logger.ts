const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'tokenhash',
  'secret',
  'answer',
  'answers',
  'answerhash',
  'recoverycode',
  'code',
  'cookie',
  'authorization',
  'confidentialnotes',
  'supportingevidence',
  'ciphertext',
  'iv',
  'authtag'
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    const entry = {
      level: 'info',
      timestamp: new Date().toISOString(),
      message,
      ...(meta ? (sanitizeValue(meta) as Record<string, unknown>) : {})
    };
    console.log(JSON.stringify(entry));
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    const entry = {
      level: 'warn',
      timestamp: new Date().toISOString(),
      message,
      ...(meta ? (sanitizeValue(meta) as Record<string, unknown>) : {})
    };
    console.warn(JSON.stringify(entry));
  },
  error(message: string, meta?: Record<string, unknown>) {
    const entry = {
      level: 'error',
      timestamp: new Date().toISOString(),
      message,
      ...(meta ? (sanitizeValue(meta) as Record<string, unknown>) : {})
    };
    console.error(JSON.stringify(entry));
  }
};
