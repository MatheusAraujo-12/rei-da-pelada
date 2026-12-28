const test = require('node:test');
const assert = require('node:assert/strict');

const { _internal } = require('./match.service');
const { normalizePlayerStats, deriveScoreFromStats } = _internal;

test('normalizePlayerStats clamps negative values to zero', () => {
    const result = normalizePlayerStats({
        p1: { goals: -3, assists: 2, saves: -1 },
    });

    assert.equal(result.p1.goals, 0);
    assert.equal(result.p1.assists, 2);
    assert.equal(result.p1.saves, 0);
});

test('normalizePlayerStats rounds non-integer input and defaults missing fields to zero', () => {
    const result = normalizePlayerStats({
        p1: { goals: 2.7 },
    });

    assert.equal(result.p1.goals, 3);
    assert.equal(result.p1.ownGoals, 0);
    assert.equal(result.p1.redCards, 0);
});

test('deriveScoreFromStats never returns a negative score even with malformed input', () => {
    const score = deriveScoreFromStats({
        teams: { teamA: [{ id: 'a1' }], teamB: [{ id: 'b1' }] },
        playerStats: { a1: { goals: -5 } },
    });

    assert.equal(score.teamA, 0);
    assert.equal(score.teamB, 0);
});

test('deriveScoreFromStats sums goals for the scoring team and own goals for the opponent', () => {
    const score = deriveScoreFromStats({
        teams: { teamA: [{ id: 'a1' }], teamB: [{ id: 'b1' }] },
        playerStats: {
            a1: { goals: 2, ownGoals: 1 },
            b1: { goals: 1 },
        },
    });

    // a1 scores 2 for teamA, a1's own goal counts for teamB, b1 scores 1 for teamB.
    assert.equal(score.teamA, 2);
    assert.equal(score.teamB, 2);
});

test('exchangePlayerSlots mantém tamanho, ordem e identidade dos times e reservas', () => {
    const teams = [['1','2'], ['3','4'], ['5','6'], ['7','8']].map(team => team.map(id => ({id})));
    const next = _internal.exchangePlayerSlots(teams, _internal.findPlayerLocation(teams, '1'), _internal.findPlayerLocation(teams, '6'));
    assert.deepEqual(next.map(team => team.map(p => p.id)), [['6','2'], ['3','4'], ['5','1'], ['7','8']]);
    const benchSwap = _internal.exchangePlayerSlots(next, _internal.findPlayerLocation(next, '3'), _internal.findPlayerLocation(next, '7'));
    assert.deepEqual(benchSwap.map(team => team.map(p => p.id)), [['6','2'], ['7','4'], ['5','1'], ['3','8']]);
    assert.deepEqual(teams[0].map(p => p.id), ['1','2']);
});

test('deriveResultsPerPlayer mantém o resultado coerente após alterar o placar', () => {
    const teams = {teamA:[{id:'a'}],teamB:[{id:'b'}]};
    assert.deepEqual(_internal.deriveResultsPerPlayer(teams,{teamA:0,teamB:2}),{a:'loss',b:'win'});
    assert.deepEqual(_internal.deriveResultsPerPlayer(teams,{teamA:1,teamB:1}),{a:'draw',b:'draw'});
});

test('normalizacao do servidor conserva ancora de tempo em substituicoes', () => {
    const {normalizeLiveMatchForFirestore} = require('./match.live-state');
    const state = normalizeLiveMatchForFirestore({allTeams:[[{id:'a'}],[{id:'b'}],[]],numberOfTeams:2,timeLeft:42,timeLeftUpdatedAt:123456,isPaused:false});
    assert.equal(state.timeLeftUpdatedAt,123456);
});

test('estatisticas editadas nao aceitam IDs sem evidencias de participacao', () => {
    const match={teams:{teamA:[{id:'a'}],teamB:[{id:'b'}]},events:[{type:'substitution',teamKey:'teamA',playerOutId:'out',playerInId:'a'}]};
    const stats=normalizePlayerStats({a:{goals:1},out:{assists:2},ghost:{goals:99}},match);
    assert.deepEqual(Object.keys(stats).sort(),['a','out']);
});
