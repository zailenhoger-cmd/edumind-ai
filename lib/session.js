import { createHmac, timingSafeEqual } from 'node:crypto';
const WEEK = 7 * 24 * 3600;
const sign = data => createHmac('sha256', process.env.SESSION_SECRET).update(data).digest('base64url');

export function cookie(user) {
  let value = '', age = 0;
  if (user) {
    const data = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + WEEK * 1000 })).toString('base64url');
    value = `${data}.${sign(data)}`;
    age = WEEK;
  }
  return `session=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
}

export function getUser(req) {
  const [data, mac] = (/(?:^|; )session=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '').split('.');
  if (!data || !mac || !process.env.SESSION_SECRET) return null;
  const a = Buffer.from(mac), b = Buffer.from(sign(data));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const user = JSON.parse(Buffer.from(data, 'base64url'));
  return user.exp > Date.now() ? user : null;
}

export const sameOrigin = req => !req.headers.origin || new URL(req.headers.origin).host === req.headers.host;
