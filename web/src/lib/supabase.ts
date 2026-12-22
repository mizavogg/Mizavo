/* Mizavo — the shared database connection.
   The project address and publishable key are safe in a web page:
   the database's own rules decide what each logged-in user can see or change. */
import { createClient } from '@supabase/supabase-js';
import { DB_KEY, DB_URL } from './site';

export const supabase = createClient(DB_URL, DB_KEY);
(globalThis as { mzDb?: boolean }).mzDb = true;   // tells the nav this page has the login code loaded (build 86)

/** Call a database function. Throws an Error with the database's message if it fails. */
export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Start Twitch login; Twitch sends the browser back to this same page. */
/** path: where Twitch sends them back to (default: this page). */
export async function loginWithTwitch(path = window.location.pathname): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'twitch',
    // channel:bot = "allow Mizavo's chat bot in your chat", so the server can read answers (trusted scoring, Nov 14)
    options: { redirectTo: window.location.origin + path, scopes: 'channel:bot' },
  });
  if (error) throw new Error(error.message);
}
