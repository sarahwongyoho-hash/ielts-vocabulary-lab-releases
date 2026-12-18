import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';

const app = express();
app.use(cors()); app.use(express.json({ limit: '1mb' }));
const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_ANON_KEY || '');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function requireUser(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sign in required.' });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session.' });
  req.user = data.user; next();
}
app.get('/health', (_req, res) => res.json({ ok: true, service: 'IELTS Vocabulary Lab API' }));
app.post('/api/grade/open-response', requireUser, async (req, res) => {
  try {
    const { prompt, response, level = 'IELTS foundation', rubric = 'Vocabulary accuracy, grammar, clarity, relevance' } = req.body || {};
    if (!prompt || !response || String(response).length > 8000) return res.status(400).json({ error: 'Provide a prompt and response (max 8000 characters).' });
    const result = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are a careful IELTS English tutor. Assess only the learner response, do not invent criteria. Return JSON with: overall_band_estimate (number or null), strengths (array), errors (array of objects with original, correction, explanation), improved_answer (string), next_practice (array). State that any band estimate is indicative, not an official IELTS score.' },
        { role: 'user', content: JSON.stringify({ prompt, response, level, rubric }) }
      ]
    });
    res.json({ assessment: JSON.parse(result.choices[0].message.content || '{}'), usage: result.usage || null });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Grading service failed.' }); }
});
const port = Number(process.env.PORT || 8787); app.listen(port, () => console.log(`IELTS Lab API listening on ${port}`));
