/* Mizavo — the public address, used in share text and on-stream marks.
   Change it here only. (Links inside the site use the current address, so the old
   workers.dev address keeps working too.) */
export const SITE_HOST = 'mizavo.gg';
export const SITE_URL = 'https://' + SITE_HOST;

/** A streamer's public channel page. Lives here (not in boards.ts) so the nav can use it without loading the database code. */
export const channelUrl = (login: string) => `/channel?c=${encodeURIComponent(login)}`;

/** The database's public address and publishable key (safe in a web page: the database's own rules decide what each
    user can see or change). Here so small code like the visitor counter can reach it without the full login code. */
export const DB_URL = 'https://puhnuwstlujkvevsromj.supabase.co';
export const DB_KEY = 'sb_publishable_hu0RB8qzJWkgLMXkVh7tgg_GrV5EpA9';
