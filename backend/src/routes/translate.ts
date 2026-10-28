import { Router, Request, Response, RequestHandler } from 'express';
import crypto from 'crypto';
import prisma from '../prismaClient';
import { rateLimit } from '../lib/rateLimit';

const router = Router();

// Deliberately not gated behind authenticateToken: the worker app's entire
// API is unauthenticated (no JWT middleware anywhere in workers.ts), so
// requiring a token here would silently reject every worker-app request.
// This endpoint only proxies/caches translations of already-public admin
// content — there's no user data to protect — so an open endpoint is an
// acceptable trade-off to support both apps consistently.
const hashText = (text: string) => crypto.createHash('sha256').update(text).digest('hex');

// MyMemory is a free, keyless translation API — see checkout.html/razorpay.ts
// for the pattern of calling an external HTTP API directly. Passing an email
// (MYMEMORY_EMAIL) raises the free daily word limit; without one it still
// works, just at a lower limit. A failed/timed-out call falls back to the
// original text rather than throwing, so a translation hiccup never breaks
// the screen that asked for it — the caller always gets *something* back.
const translateViaMyMemory = async (text: string, targetLang: string): Promise<string> => {
  const email = process.env.MYMEMORY_EMAIL;
  const params = new URLSearchParams({
    q: text,
    langpair: `en|${targetLang}`,
  });
  if (email) params.set('de', email);

  const res = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`);
  if (!res.ok) throw new Error(`MyMemory request failed with status ${res.status}`);
  const data: any = await res.json();
  const translated = data?.responseData?.translatedText;
  if (!translated || typeof translated !== 'string') throw new Error('MyMemory returned no translation');
  return translated;
};

// Translates a batch of admin-entered strings (category names, descriptions,
// etc.) into targetLang, caching every result so the same string is never
// translated twice for the same language — see TranslationCache in
// schema.prisma. Both apps call this instead of embedding any translation
// logic/keys client-side.
const translateBatch: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { texts, targetLang } = req.body as { texts?: string[]; targetLang?: string };

    if (!Array.isArray(texts) || !targetLang) {
      res.status(400).json({ message: 'texts (array) and targetLang are required.' });
      return;
    }
    // Public route, and each new text costs a call to the translation
    // service (which has a daily limit for all users together).
    if (texts.length > 1000 || texts.some((t) => typeof t === 'string' && t.length > 5000) || !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(String(targetLang))) {
      res.status(400).json({ message: 'Too many or too long texts, or an unknown language.' });
      return;
    }

    // English source text needs no translation into English.
    if (targetLang === 'en') {
      res.json({ translations: texts });
      return;
    }

    const cleanTexts = texts.map((t) => (typeof t === 'string' ? t : ''));
    const hashes = cleanTexts.map((t) => hashText(t));

    const cached = await prisma.translationCache.findMany({
      where: { targetLang, sourceHash: { in: hashes } },
    });
    const cacheByHash = new Map(cached.map((c) => [c.sourceHash, c.translatedText]));

    const results: string[] = new Array(cleanTexts.length);
    const toTranslate: { index: number; text: string; hash: string }[] = [];

    cleanTexts.forEach((text, i) => {
      if (!text.trim()) {
        results[i] = text;
        return;
      }
      const hit = cacheByHash.get(hashes[i]);
      if (hit !== undefined) {
        results[i] = hit;
      } else {
        toTranslate.push({ index: i, text, hash: hashes[i] });
      }
    });

    if (toTranslate.length > 0) {
      const translated = await Promise.all(
        toTranslate.map(async ({ text }) => {
          try {
            return await translateViaMyMemory(text, targetLang);
          } catch (err: any) {
            console.warn('[Translate] MyMemory failed for a string, falling back to original:', err?.message);
            return text;
          }
        })
      );

      toTranslate.forEach(({ index }, i) => {
        results[index] = translated[i];
      });

      const newRows = toTranslate
        .map(({ hash, text }, i) => ({
          sourceHash: hash,
          targetLang,
          sourceText: text,
          translatedText: translated[i],
        }))
        // Never cache a string that just fell back to itself unchanged due
        // to a translation failure — otherwise a transient API outage
        // would permanently "poison" the cache with untranslated text.
        .filter((row) => row.translatedText !== row.sourceText);

      if (newRows.length > 0) {
        await prisma.translationCache.createMany({ data: newRows, skipDuplicates: true });
      }
    }

    res.json({ translations: results });
  } catch (error: any) {
    console.error('[Translate] Batch translation error:', error);
    res.status(500).json({ message: 'Translation failed.' });
  }
};

router.post('/', rateLimit('translate', 300, 15 * 60 * 1000), translateBatch as RequestHandler);

export default router;
