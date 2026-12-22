/** A URL without what follows its ? or #. */
export function stripQuery(url: string): string {
  return url.split(/[?#]/, 1)[0];
}
