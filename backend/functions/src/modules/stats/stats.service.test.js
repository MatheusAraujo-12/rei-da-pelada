const test = require('node:test');
const assert = require('node:assert/strict');

const { _internal } = require('./stats.service');
const { hasProcessedMatch, markMatchProcessed, processMatchPlayerRecord, determineRole } = _internal;

test('hasProcessedMatch is false when the player has no progression history', () => {
    assert.equal(hasProcessedMatch({}, 'match-1'), false);
});

test('hasProcessedMatch is false without a matchId (nothing to dedupe against)', () => {
    const player = { progression: { processedMatchIds: ['match-1'] } };
    assert.equal(hasProcessedMatch(player, null), false);
});

test('hasProcessedMatch is true once markMatchProcessed recorded that matchId', () => {
    const progression = markMatchProcessed({}, 'match-1');
    const player = { progression };
    assert.equal(hasProcessedMatch(player, 'match-1'), true);
    assert.equal(hasProcessedMatch(player, 'match-2'), false);
});

test('markMatchProcessed keeps only the last 200 matchIds', () => {
    let progression = {};
    for (let i = 0; i < 205; i += 1) {
        progression = markMatchProcessed(progression, `match-${i}`);
    }
    assert.equal(progression.processedMatchIds.length, 200);
    assert.equal(progression.processedMatchIds[0], 'match-5');
    assert.ok(progression.processedMatchIds.includes('match-204'));
});

test('determineRole maps goalkeeper position regardless of accents/case', () => {
    assert.equal(determineRole({ position: 'Goleiro' }), 'goalkeeper');
    assert.equal(determineRole({ position: 'goleiro' }), 'goalkeeper');
});

test('processMatchPlayerRecord increments matchesPlayed and applies goal-based gains for a line player', () => {
    const playerRecord = {
        selfOverall: { finalizacao: 50, passe: 50, desarme: 50, drible: 50, velocidade: 50 },
        progression: { matchesPlayed: 3 },
    };

    const result = processMatchPlayerRecord({
        playerRecord,
        role: 'midfielder',
        teamKey: 'teamA',
        matchStats: { goals: 2, assists: 0, tackles: 0, saves: 0, dribbles: 0, failures: 0 },
        scoreA: 3,
        scoreB: 1,
    });

    assert.equal(result.progression.matchesPlayed, 4);
    assert.equal(result.changed, true);
    // 2 goals * 2 = +4 finalizacao, clamped within [1, 99].
    assert.equal(result.skills.finalizacao, 54);
});

test('processMatchPlayerRecord returns null for a missing player record', () => {
    assert.equal(processMatchPlayerRecord({ playerRecord: null }), null);
});
