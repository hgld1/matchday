// A player counts for every country they've played a full international for. c is the one they're listed under, the latest,
// and o holds any others: Vurnon Anita won caps for the Netherlands before he played for Curaçao.
export const isFrom = (p, nat) => p.c === nat || !!p.o?.includes(nat);
