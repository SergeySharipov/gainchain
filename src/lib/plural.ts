/** "1 set", "2 sets". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
