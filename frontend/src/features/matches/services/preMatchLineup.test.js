import { movePlayerIntoActiveTeam } from './preMatchLineup';

const buildPlayer = (id, name = `Jogador ${id}`) => ({ id: String(id), name });

const buildFourTeamState = () => ({
    numberOfTeams: 4,
    activeTeamIds: [0, 1],
    allTeams: [
        [buildPlayer(1), buildPlayer(2)],
        [buildPlayer(3), buildPlayer(4)],
        [buildPlayer(5), buildPlayer(6)],
        [buildPlayer(7), buildPlayer(8)],
        [buildPlayer(9)],
    ],
});

describe('preMatchLineup movePlayerIntoActiveTeam target resolution', () => {
    test('moves a benched player into Time C (index 2), not Time A', () => {
        const result = movePlayerIntoActiveTeam({
            matchState: buildFourTeamState(),
            playerId: '9',
            targetTeamId: 2,
        });

        expect(result.allTeams[2].map((p) => p.id)).toEqual(['5', '6', '9']);
        expect(result.allTeams[0].map((p) => p.id)).toEqual(['1', '2']);
        expect(result.allTeams[4]).toEqual([]);
    });

    test('moves a benched player into Time D (index 3) using the letter form', () => {
        const result = movePlayerIntoActiveTeam({
            matchState: buildFourTeamState(),
            playerId: '9',
            targetTeamId: 'D',
        });

        expect(result.allTeams[3].map((p) => p.id)).toEqual(['7', '8', '9']);
    });

    test('still supports the legacy A/B letters for the two active teams', () => {
        const result = movePlayerIntoActiveTeam({
            matchState: buildFourTeamState(),
            playerId: '9',
            targetTeamId: 'B',
        });

        expect(result.allTeams[1].map((p) => p.id)).toEqual(['3', '4', '9']);
    });

    test('a numeric string index (as produced by a <select> onChange) resolves correctly', () => {
        const result = movePlayerIntoActiveTeam({
            matchState: buildFourTeamState(),
            playerId: '9',
            targetTeamId: Number('2'),
        });

        expect(result.allTeams[2].map((p) => p.id)).toEqual(['5', '6', '9']);
    });
});
