import { createClient } from '@supabase/supabase-js';

// Vite auto-loads .env.development for `npm run dev` and .env.production for
// `npm run build` (Vercel). .env.testing holds the saved testing credentials —
// use it via `vite --mode testing` / `vite build --mode testing` when told to.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://hwqesmnpetbynylsjeeo.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';

export const supabase = createClient(supabaseUrl, supabaseKey);
