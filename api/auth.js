import { OAuth2Client } from 'google-auth-library';
import { cookie, getUser, sameOrigin } from '../lib/session.js';
const google = new OAuth2Client();

export default async function handler(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  res.setHeader('Cache-Control', 'no-store');
  if (!clientId || !process.env.SESSION_SECRET) return res.status(500).json({ error: 'Sign-in is not set up on the server.' });
  if (req.method === 'GET') return res.status(200).json({ clientId, user: getUser(req) });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Not allowed.' });
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', cookie(null));
    return res.status(200).json({});
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const ticket = await google.verifyIdToken({ idToken: req.body?.credential, audience: clientId });
    const { sub, name, email, email_verified } = ticket.getPayload();
    if (!email_verified) throw new Error('Email not verified');
    res.setHeader('Set-Cookie', cookie({ sub, name, email }));
    return res.status(200).json({});
  } catch {
    return res.status(401).json({ error: 'Google sign-in failed. Try again.' });
  }
}
