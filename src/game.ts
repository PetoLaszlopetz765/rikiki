export type Round = {
  bids: number[];
  tricks: number[];
};

export type Game = {
  version: 1;
  players: string[];
  repeat13: number;
  rounds: Round[];
  bids: string[];
  tricks: string[];
  reviewing: boolean;
};

export function schedule(repeat13: number): number[] {
  return [
    ...Array.from({ length: 12 }, (_, i) => i + 1),
    ...Array<number>(repeat13).fill(13),
    ...Array.from({ length: 12 }, (_, i) => 12 - i),
  ];
}

export function score(bid: number, tricks: number): number {
  return bid === tricks ? 10 + 2 * tricks : -2 * Math.abs(bid - tricks);
}

export function ranking(players: string[], rounds: Round[]) {
  const sorted = players.map((name, index) => ({
    name,
    index,
    total: rounds.reduce((sum, round) => sum + score(round.bids[index], round.tricks[index]), 0),
  })).sort((a, b) => b.total - a.total || a.index - b.index);
  return sorted.map((player, index) => ({
    ...player,
    place: index > 0 && player.total === sorted[index - 1].total
      ? sorted.findIndex((other) => other.total === player.total) + 1
      : index + 1,
  }));
}

export function validateRound(bids: string[], tricks: string[], cards: number): string | null {
  const valid = (value: string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
    && Number(value) <= cards;
  if (!bids.every(valid) || !tricks.every(valid)) {
    return `Minden vállaláshoz és ütéshez adj meg egy egész számot 0 és ${cards} között.`;
  }
  if (tricks.reduce((sum, value) => sum + Number(value), 0) !== cards) {
    return `Az ütések összege pontosan ${cards} legyen.`;
  }
  return null;
}

export function createGame(players: string[], repeat13: number): Game {
  return {
    version: 1,
    players,
    repeat13,
    rounds: [],
    bids: players.map(() => ''),
    tricks: players.map(() => ''),
    reviewing: false,
  };
}

export function parseSavedGame(raw: string): Game {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null) throw new Error('Érvénytelen mentés.');
  const item = value as Record<string, unknown>;
  if (item.version !== 1 || !Array.isArray(item.players) || item.players.length < 1 ||
      !item.players.every((name: unknown) => typeof name === 'string' && name.trim().length > 0) ||
      !Number.isInteger(item.repeat13) || Number(item.repeat13) < 1 || Number(item.repeat13) > 4 ||
      !Array.isArray(item.rounds) || !Array.isArray(item.bids) || !Array.isArray(item.tricks) ||
      typeof item.reviewing !== 'boolean') {
    throw new Error('Érvénytelen mentés.');
  }
  const players: string[] = item.players;
  const bids: unknown[] = item.bids;
  const tricks: unknown[] = item.tricks;
  const cards = schedule(Number(item.repeat13));
  const validDraft = (values: unknown[]) => values.length === players.length &&
    values.every((entry) => typeof entry === 'string');
  if (!validDraft(item.bids) || !validDraft(item.tricks) || item.rounds.length > cards.length ||
      (item.reviewing && item.rounds.length === 0) || (!item.reviewing && item.rounds.length === cards.length)) {
    throw new Error('Érvénytelen mentés.');
  }
  const rounds: Round[] = item.rounds.map((round: unknown, index: number) => {
    if (typeof round !== 'object' || round === null) throw new Error('Érvénytelen mentés.');
    const r = round as Record<string, unknown>;
    if (!Array.isArray(r.bids) || !Array.isArray(r.tricks) ||
        r.bids.length !== players.length || r.tricks.length !== players.length ||
        !r.bids.every(Number.isSafeInteger) || !r.tricks.every(Number.isSafeInteger) ||
        validateRound(r.bids.map(String), r.tricks.map(String), cards[index]) !== null) {
      throw new Error('Érvénytelen mentés.');
    }
    return { bids: r.bids, tricks: r.tricks };
  });
  if (item.reviewing) {
    const last = rounds[rounds.length - 1];
    if (last.bids.some((v, i) => String(v) !== bids[i]) ||
        last.tricks.some((v, i) => String(v) !== tricks[i])) {
      throw new Error('Érvénytelen mentés.');
    }
  }
  return {
    version: 1, players, repeat13: Number(item.repeat13), rounds,
    bids: item.bids, tricks: item.tricks, reviewing: item.reviewing,
  };
}
