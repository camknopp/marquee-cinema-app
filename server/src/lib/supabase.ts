import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env')
}

// Service role client — bypasses RLS. Never expose this key to the browser.
export const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
})
