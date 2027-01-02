/** The words under a number: only what is not zero. */
export const counts = (...parts: [number, string][]) => parts.filter(([n]) => n > 0).map(([n, word]) => `${n} ${word}`).join(' · ')
