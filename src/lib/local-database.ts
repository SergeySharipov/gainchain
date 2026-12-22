const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** Whether a Postgres address is on this machine. Anything unclear counts as not. */
export function isLocalDatabase(databaseUrl: string | undefined): boolean {
  if (!databaseUrl || !URL.canParse(databaseUrl)) return false;
  const url = new URL(databaseUrl);
  // A `host` parameter overrides the one in the address.
  return LOCAL_HOSTS.includes(url.hostname) && !url.searchParams.has("host");
}
