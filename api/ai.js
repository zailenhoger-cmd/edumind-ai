// Vercel serverless function: the only place the API key is used.
import { getUser, sameOrigin } from '../lib/session.js';
const hits = new Map(); // best-effort per-instance rate limit
const SYSTEM = 'You are EduMind AI, a study assistant for students. Stay on learning topics and be accurate.';

export default async function handler(req, res) {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  if (!sameOrigin(req)) return fail(403, 'Not allowed.');
  const user = getUser(req);
  if (!user) return fail(401, 'Please sign in again (reload the page).');
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail(500, 'The server is missing GEMINI_API_KEY.');

  const now = Date.now();
  const recent = (hits.get(user.sub) || []).filter(t => now - t < 60000);
  if (recent.length >= 20) return fail(429, 'Too many requests.');
  hits.set(user.sub, [...recent, now]);

  const { messages, json } = req.body || {};
  const valid = Array.isArray(messages) && messages.length > 0 && messages.length <= 60 &&
    messages.every(m => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string');
  if (!valid) return fail(400, 'Invalid request.');
  if (messages.reduce((n, m) => n + m.content.length, 0) > 120000) return fail(413, 'That is too long.');

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 8192, ...(json && { responseMimeType: 'application/json' }) },
      }),
    });
    if (!r.ok) {
      console.error(r.status, await r.text());
      return fail(r.status === 429 ? 429 : 502, 'The AI provider rejected the request.');
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const dec = new TextDecoder();
    let buf = '';
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const parts = JSON.parse(line.slice(5)).candidates?.[0]?.content?.parts || [];
        for (const p of parts) if (p.text && !p.thought) res.write(p.text);
      }
    }
    res.end();
  } catch (e) {
    console.error(e);
    if (res.headersSent) res.end();
    else fail(502, 'Could not reach the AI provider.');
  }
}
