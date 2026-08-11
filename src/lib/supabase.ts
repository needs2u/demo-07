import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://hwqesmnpetbynylsjeeo.supabase.co';
const supabaseKey = 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';

export const supabase = createClient(supabaseUrl, supabaseKey);
