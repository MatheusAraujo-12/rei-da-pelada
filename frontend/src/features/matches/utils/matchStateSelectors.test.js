import {
    getActiveTeamIds,
    getActivePlayers,
    getAvailableSubstitutes,
    getFixedTeams,
    getLooseBenchPlayers,
    getOutsideTeamEntries,
    reorderWaitingTeams,
    getPlayersOutsideCurrentGame,
    getPlayingTeams,
    getBenchQueue,
    updateReservePriority,
} from './matchStateSelectors';

const p = (id, name = `Jogador ${id}`) => ({ id: String(id), name });

const buildState = (overrides = {}) => ({
    numberOfTeams: 4,
    activeTeamIds: [0, 1],
    allTeams: [
        [p(1), p(2)],       // time 0 (ativo A)
        [p(3), p(4)],       // time 1 (ativo B)
        [p(5), p(6)],       // time 2 (reserva esperando)
        [p(7), p(8)],       // time 3 (reserva esperando)
        [p(9), p(10)],      // bench (índice 4 = getBenchIndex(4))
    ],
    ...overrides,
});

test('prioridade mantém quem já esperava e coloca quem acaba de sair no final da fila',()=>{
    const state=buildState();
    const before=updateReservePriority([],getBenchQueue(state),['9','5','6','7','8','10']);
    expect(before).toEqual(['9','5','6','7','8','10']);
    const after=buildState({allTeams:[[p(9),p(2)],[p(3),p(4)],[p(5),p(6)],[p(7),p(8)],[p(1),p(10),p(11)]]});
    const updated=updateReservePriority(before,getBenchQueue(after),['1','9','5','6','7','8','10','11']);
    expect(updated).toEqual(['5','6','7','8','10','1','11']);
    expect(getAvailableSubstitutes({...after,reservePriorityIds:updated}).map(player=>player.id)).toEqual(updated);
});

describe('getActiveTeamIds', () => {
    test('retorna os ids dos times ativos normalizados', () => {
        expect(getActiveTeamIds(buildState())).toEqual([0, 1]);
    });

    test('usa fallback [0, 1] quando activeTeamIds está ausente', () => {
        const result = getActiveTeamIds({ numberOfTeams: 2, allTeams: [] });
        expect(result).toEqual([0, 1]);
    });
});

describe('getFixedTeams', () => {
    test('retorna array com numberOfTeams times', () => {
        const teams = getFixedTeams(buildState());
        expect(teams).toHaveLength(4);
    });

    test('cada posição tem os jogadores corretos', () => {
        const teams = getFixedTeams(buildState());
        expect(teams[0].map((pl) => pl.id)).toEqual(['1', '2']);
        expect(teams[1].map((pl) => pl.id)).toEqual(['3', '4']);
    });
});

describe('getActivePlayers', () => {
    test('retorna somente jogadores dos times ativos', () => {
        const players = getActivePlayers(buildState());
        const ids = players.map((pl) => pl.id);
        expect(ids).toContain('1');
        expect(ids).toContain('3');
        expect(ids).not.toContain('5');
        expect(ids).not.toContain('9');
    });

    test('deduplica jogadores repetidos', () => {
        const state = buildState({
            allTeams: [
                [p(1), p(1)],
                [p(2)],
                [], [], [],
            ],
        });
        const players = getActivePlayers(state);
        const ids = players.map((pl) => pl.id);
        expect(ids.filter((id) => id === '1')).toHaveLength(1);
    });
});

describe('getPlayingTeams', () => {
    test('retorna teamA e teamB com os jogadores corretos', () => {
        const { teamA, teamB } = getPlayingTeams(buildState());
        expect(teamA.map((pl) => pl.id)).toEqual(['1', '2']);
        expect(teamB.map((pl) => pl.id)).toEqual(['3', '4']);
    });
});

describe('getLooseBenchPlayers', () => {
    test('retorna jogadores do banco (último índice)', () => {
        const players = getLooseBenchPlayers(buildState());
        const ids = players.map((pl) => pl.id);
        expect(ids).toContain('9');
        expect(ids).toContain('10');
    });

    test('retorna array vazio se banco está vazio', () => {
        const state = buildState({
            allTeams: [[p(1)], [p(2)], [], [], []],
        });
        expect(getLooseBenchPlayers(state)).toEqual([]);
    });
});

describe('getAvailableSubstitutes', () => {
    test('exclui jogadores já ativos', () => {
        const substitutes = getAvailableSubstitutes(buildState());
        const ids = substitutes.map((pl) => pl.id);
        expect(ids).not.toContain('1');
        expect(ids).not.toContain('3');
    });

    test('inclui jogadores fora do jogo (times de espera e banco)', () => {
        const substitutes = getAvailableSubstitutes(buildState());
        const ids = substitutes.map((pl) => pl.id);
        expect(ids).toContain('5');
        expect(ids).toContain('9');
    });
});

describe('getPlayersOutsideCurrentGame', () => {
    test('inclui banco e times de espera', () => {
        const players = getPlayersOutsideCurrentGame(buildState());
        const ids = players.map((pl) => pl.id);
        ['5', '6', '7', '8', '9', '10'].forEach((id) => expect(ids).toContain(id));
    });

    test('não inclui jogadores dos times ativos', () => {
        const players = getPlayersOutsideCurrentGame(buildState());
        const ids = players.map((pl) => pl.id);
        expect(ids).not.toContain('1');
        expect(ids).not.toContain('3');
    });
});

describe('waiting team order', () => {
    test('ignora banco, times ativos e posicoes vazias sem criar equipe extra', () => {
        const state = buildState({allTeams: [[p(1)], [p(2)], [], [p(3)], [p(4)], [p(5)]]});
        expect(getOutsideTeamEntries(state).map(t => t.index)).toEqual([3, 5]);
        const next = reorderWaitingTeams(state, 0, 'down');
        expect(next.map(team => team.map(p => p.id))).toEqual([['1'], ['2'], [], ['5'], ['4'], ['3']]);
        expect(getOutsideTeamEntries({...state, allTeams: next}).map(t => t.index)).toEqual([3, 5]);
    });
    test('exclui os times ativos mesmo quando a partida nao usa A e B', () => {
        const state = buildState({activeTeamIds: [1,3]});
        expect(getOutsideTeamEntries(state).map(t => t.index)).toEqual([0, 2]);
        expect(getAvailableSubstitutes(state).map(p => p.id)).toEqual(['1','2','5','6','9','10']);
    });
});
