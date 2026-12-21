import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, parseSavedGame, ranking, schedule, score, validEntries, validateRound } from './game.ts';

test('az Excel szerinti pontozás és eltérés', () => {
  assert.equal(score(0, 0), 10);
  assert.equal(score(2, 2), 14);
  assert.equal(score(1, 3), -4);
  assert.equal(score(3, 1), -4);
});

test('az osztássorozat tartalmazza a kért 13-asokat és visszatér 1-ig', () => {
  assert.equal(schedule(13, 1).length, 25);
  assert.equal(schedule(13, 4).length, 28);
  assert.deepEqual(schedule(13, 4).slice(11, 17), [12, 13, 13, 13, 13, 12]);
  assert.equal(schedule(13, 1).at(-1), 1);
});

test('egyéni maximum és ismétlés alapján épül fel a teljes osztássorozat', () => {
  assert.deepEqual(schedule(3, 2), [1, 2, 3, 3, 2, 1]);
  assert.deepEqual(schedule(1, 1), [1]);
  assert.deepEqual(schedule(1, 4), [1, 1, 1, 1]);
  assert.equal(schedule(52, 4).length, 106);
});

test('az ütések és vállalások egész, lehetséges értékek és az ütések összege helyes', () => {
  assert.equal(validateRound(['0', '1'], ['0', '1'], 1), null);
  assert.equal(validateRound(['', '1'], ['0', '1'], 1), 'errInput');
  assert.equal(validateRound(['0', '1'], ['0', '0'], 1), 'errSum');
  for (const [bids, tricks] of [[['', '1'], ['0', '1']], [['0', '2'], ['0', '1']], [['0', '1'], ['-1', '2']], [['0', '1'], ['0', '0']], [['0', '1'], ['0.5', '0.5']]]) {
    assert.notEqual(validateRound(bids, tricks, 1), null);
  }
});

test('a rangsor pontszám szerint rendez, holtversenyben azonos helyezéssel', () => {
  const result = ranking(['A', 'B', 'C'], [{ bids: [1, 0, 0], tricks: [1, 0, 0] }]);
  assert.deepEqual(result.map(({ name, place, total }) => [name, place, total]), [
    ['A', 1, 12], ['B', 2, 10], ['C', 2, 10],
  ]);
  assert.deepEqual(ranking(['A', 'B', 'C'], [{ bids: [0, 0, 1], tricks: [0, 0, 0] }]).map(x => x.place), [1, 1, 3]);
});

test('a mentés visszatölthető, a hibás vagy ellentmondásos mentés nem', () => {
  const game = createGame(['A', 'B'], 3, 2);
  assert.deepEqual(parseSavedGame(JSON.stringify(game)), game);
  const scored = { ...game, rounds: [{ bids: [0, 1], tricks: [0, 1] }], bids: ['0', '1'], tricks: ['0', '1'], reviewing: true, phase: 'tricks' };
  assert.deepEqual(parseSavedGame(JSON.stringify(scored)), scored);
  assert.throws(() => parseSavedGame(JSON.stringify({ ...scored, tricks: ['1', '1'] })));
  assert.throws(() => parseSavedGame(JSON.stringify({ ...scored, rounds: [{ bids: [0, 1], tricks: [-1, 2] }] })));
  assert.throws(() => parseSavedGame(JSON.stringify({ ...game, maxCards: 0 })));
  assert.throws(() => parseSavedGame(JSON.stringify({ ...game, maxCards: 53 })));
  assert.throws(() => parseSavedGame(JSON.stringify({ ...game, peakRounds: 5 })));
});

test('a régi Excel-alapú mentés megőrzi az állapotot és 13 lapos maximumra vált', () => {
  const legacy = {
    version: 1, players: ['A', 'B'], repeat13: 3,
    rounds: [{ bids: [1, 0], tricks: [1, 0] }],
    bids: ['1', '0'], tricks: ['1', '0'], reviewing: true,
  };
  assert.deepEqual(parseSavedGame(JSON.stringify(legacy)), {
    version: 3, players: legacy.players, ruleset: 'excel', maxCards: 13, peakRounds: 3,
    rounds: legacy.rounds, bids: legacy.bids, tricks: legacy.tricks, reviewing: true, phase: 'tricks',
  });
});

test('a vállalások külön ellenőrizhetők, és a beviteli szakasz megőrződik', () => {
  assert.equal(validEntries(['0', '1'], 1), true);
  assert.equal(validEntries(['0', ''], 1), false);
  assert.equal(validEntries(['0', '2'], 1), false);
  const game = { ...createGame(['A', 'B'], 13, 2, 'custom'), bids: ['0', '1'], tricks: ['0', ''], phase: 'tricks' };
  assert.deepEqual(parseSavedGame(JSON.stringify(game)), game);
  assert.throws(() => parseSavedGame(JSON.stringify({ ...game, bids: ['', '1'] })));
});

test('a korábbi félbehagyott bevitel megmarad migrációkor', () => {
  const legacy = { version: 2, players: ['A', 'B'], maxCards: 3, peakRounds: 1, rounds: [], bids: ['0', '1'], tricks: ['0', ''], reviewing: false };
  const game = parseSavedGame(JSON.stringify(legacy));
  assert.equal(game.phase, 'tricks');
  assert.deepEqual(game.tricks, legacy.tricks);
  const incomplete = parseSavedGame(JSON.stringify({ ...legacy, bids: ['', '1'] }));
  assert.equal(incomplete.phase, 'bids');
  assert.deepEqual(incomplete.tricks, legacy.tricks);
});
