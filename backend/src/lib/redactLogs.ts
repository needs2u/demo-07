import { inspect } from 'util';

// The server logs (Railway) must never carry the database password. Prisma's
// own errors name only the database server's address, but a log line once
// printed the whole DATABASE_URL (routes/categories.ts). Whatever reaches the
// console from now on has any connection string's password masked, and the
// passwords of DATABASE_URL / DIRECT_URL themselves wherever they appear.
// Imported first in server.ts, so it covers every module.
const CONNECTION_STRING = /(postgres(?:ql)?:\/\/[^:\s/@'"`]+:)[^@\s'"`]+@/gi;

const passwords = (): string[] => {
  const found: string[] = [];
  for (const name of ['DATABASE_URL', 'DIRECT_URL', 'TARGET_DATABASE_URL']) {
    try {
      const password = new URL(process.env[name] || '').password;
      if (password.length >= 8) found.push(password, decodeURIComponent(password));
    } catch {
      // Not set, or not a URL.
    }
  }
  return found;
};

const mask = (text: string): string => {
  let out = text.replace(CONNECTION_STRING, '$1***@');
  for (const password of passwords()) out = out.split(password).join('***');
  return out;
};

const redact = (value: unknown): unknown => {
  if (typeof value === 'string') return mask(value);
  if (value && typeof value === 'object') {
    const text = inspect(value, { depth: 4 });
    const masked = mask(text);
    return masked === text ? value : masked;
  }
  return value;
};

for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
  const original = console[method].bind(console);
  console[method] = (...args: unknown[]) => original(...args.map(redact));
}
