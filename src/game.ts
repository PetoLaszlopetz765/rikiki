export type Round = {
  bids: number[];
  tricks: number[];
};

export type Game = {
  version: 3;
  players: string[];
  ruleset: 'excel' | 'custom';
  maxCards: number;
  peakRounds: number;
  rounds: Round[];
  bids: string[];
  tricks: string[];
  reviewing: boolean;
  phase: 'bids' | 'tricks';
};

export function schedule(maxCards: number, peakRounds: number): number[] {
  return [
    ...Array.from({ length: maxCards - 1 }, (_, i) => i + 1),
    ...Array<number>(peakRounds).fill(maxCards),
    ...Array.from({ length: maxCards - 1 }, (_, i) => maxCards - i - 1),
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

export function validEntries(entries: string[], cards: number): boolean {
  return entries.every((value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
    && Number(value) <= cards);
}

export function validateRound(bids: string[], tricks: string[], cards: number): 'errInput' | 'errSum' | null {
  if (!validEntries(bids, cards) || !validEntries(tricks, cards)) {
    return 'errInput';
  }
  if (tricks.reduce((sum, value) => sum + Number(value), 0) !== cards) {
    return 'errSum';
  }
  return null;
}

export function createGame(players: string[], maxCards: number, peakRounds: number, ruleset: Game['ruleset'] = maxCards === 13 ? 'excel' : 'custom'): Game {
  return {
    version: 3,
    players,
    ruleset,
    maxCards,
    peakRounds,
    rounds: [],
    bids: players.map(() => ''),
    tricks: players.map(() => ''),
    reviewing: false,
    phase: 'bids',
  };
}

export function parseSavedGame(raw: string): Game {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null) throw new Error('Érvénytelen mentés.');
  const item = value as Record<string, unknown>;
  const maxCards = item.version === 1 ? 13 : item.maxCards;
  const peakRounds = item.version === 1 ? item.repeat13 : item.peakRounds;
  if ((item.version !== 1 && item.version !== 2 && item.version !== 3) ||
      !Array.isArray(item.players) || item.players.length < 1 ||
      !item.players.every((name: unknown) => typeof name === 'string' && name.trim().length > 0) ||
      !Number.isInteger(maxCards) || Number(maxCards) < 1 || Number(maxCards) > 52 ||
      !Number.isInteger(peakRounds) || Number(peakRounds) < 1 || Number(peakRounds) > 4 ||
      !Array.isArray(item.rounds) || !Array.isArray(item.bids) || !Array.isArray(item.tricks) ||
      typeof item.reviewing !== 'boolean') {
    throw new Error('Érvénytelen mentés.');
  }
  const players: string[] = item.players;
  const cards = schedule(Number(maxCards), Number(peakRounds));
  if (item.version === 3 && (
    (item.ruleset !== 'excel' && item.ruleset !== 'custom') ||
    (item.ruleset === 'excel' && maxCards !== 13) ||
    (item.phase !== 'bids' && item.phase !== 'tricks')
  )) throw new Error('Érvénytelen mentés.');
  const validDraft = (values: unknown[]): values is string[] => values.length === players.length &&
    values.every((entry) => typeof entry === 'string');
  if (!validDraft(item.bids) || !validDraft(item.tricks) || item.rounds.length > cards.length ||
      (item.reviewing && item.rounds.length === 0) || (!item.reviewing && item.rounds.length === cards.length)) {
    throw new Error('Érvénytelen mentés.');
  }
  const bids = item.bids;
  const tricks = item.tricks;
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
  const phase = item.version === 3 ? item.phase :
    item.reviewing || (validEntries(bids, cards[item.rounds.length]) && tricks.some((v) => v !== '')) ? 'tricks' : 'bids';
  if ((phase === 'tricks' || item.reviewing) &&
      !validEntries(bids, cards[item.reviewing ? item.rounds.length - 1 : item.rounds.length])) {
    throw new Error('Érvénytelen mentés.');
  }
  if (item.reviewing && phase !== 'tricks') throw new Error('Érvénytelen mentés.');
  return {
    version: 3, players, ruleset: item.version === 3 && item.ruleset === 'custom' ? 'custom' : maxCards === 13 ? 'excel' : 'custom',
    maxCards: Number(maxCards), peakRounds: Number(peakRounds), rounds,
    bids: item.bids, tricks: item.tricks, reviewing: item.reviewing, phase: phase === 'tricks' ? 'tricks' : 'bids',
  };
}
