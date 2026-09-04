import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';

// Translates admin-entered content (category/subcategory names,
// descriptions, "what's included" bullets, etc.) into the currently
// selected app language via the backend's cached MyMemory-backed
// /api/translate endpoint (see useStore.ts's translateTexts). Static UI
// text should keep using useTranslation()/t() from constants/translations.ts
// — these hooks are only for text that comes from the database, which
// t() has no key for.

export function useDynamicText(text?: string | null): string {
  const language = useStore((s) => s.language);
  const translateTexts = useStore((s) => s.translateTexts);
  const [translated, setTranslated] = useState(text || '');

  useEffect(() => {
    if (!text) {
      setTranslated('');
      return;
    }
    if (language === 'en') {
      setTranslated(text);
      return;
    }
    let cancelled = false;
    translateTexts([text]).then((results) => {
      if (!cancelled) setTranslated(results[0] || text);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, language]);

  return translated;
}

export function useDynamicTexts(texts: (string | null | undefined)[]): string[] {
  const language = useStore((s) => s.language);
  const translateTexts = useStore((s) => s.translateTexts);
  const clean = texts.map((t) => t || '');
  const key = clean.join('');
  const [translated, setTranslated] = useState<string[]>(clean);

  useEffect(() => {
    if (language === 'en') {
      setTranslated(clean);
      return;
    }
    let cancelled = false;
    translateTexts(clean).then((results) => {
      if (!cancelled) setTranslated(results);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, language]);

  return translated;
}
