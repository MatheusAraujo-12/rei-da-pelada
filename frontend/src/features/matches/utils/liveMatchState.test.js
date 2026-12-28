import countParticipants from './countParticipants';
import { getAvailableSubstitutes, getBenchPlayers, getWaitingTeams } from './matchStateSelectors';
import rebuildTeamsIfNeeded from './rebuildTeamsIfNeeded';
import { buildTeamsForMatch } from './teamBuilder';
import validateLiveMatchState from './validateLiveMatchState';
import validateParticipants from './validateParticipants';
import { movePlayerIntoActiveTeam, movePlayerToBench } from '../services/preMatchLineup';

const buildPlayer = (id, name = `Jogador ${id}`) => ({ id: String(id), name });

describe('live match utils', () => {
    test('countParticipants ignores duplicates and invalid placeholders', () => {
        const teams = {
            teamA: [buildPlayer(1), buildPlayer(2), { id: null, name: 'placeholder' }],
            teamB: [buildPlayer(2), buildPlayer(3), { id: 'x', removed: true }],
        };

        expect(countParticipants(teams)).toBe(3);
    });

    test('validateParticipants reports duplicates', () => {
        const result = validateParticipants([
            [buildPlayer(1), buildPlayer(2)],
            [buildPlayer(2), buildPlayer(3)],
        ]);

        expect(result.isValid).toBe(false);
        expect(result.duplicates).toHaveLength(1);
        expect(result.count).toBe(3);
    });

    test('rebuildTeamsIfNeeded restores missing fixed team slots', () => {
        const rebuilt = rebuildTeamsIfNeeded({
            teams: [
                [buildPlayer(1), buildPlayer(2)],
                [buildPlayer(3), buildPlayer(4)],
                [buildPlayer(5), buildPlayer(6)],
                [buildPlayer(7), buildPlayer(8)],
            ],
            numberOfTeams: 4,
        });

        expect(rebuilt.allTeams).toHaveLength(5);
        expect(rebuilt.allTeams[4]).toEqual([]);
    });

    test('validateLiveMatchState rehydrates a broken live snapshot safely', () => {
        const restoredState = validateLiveMatchState({
            matchId: 'live-1',
            numberOfTeams: 4,
            timeLeft: 600,
            isPaused: true,
            score: { teamA: 0, teamB: 0 },
            allTeams: [
                [buildPlayer(1), buildPlayer(2)],
                [buildPlayer(3), buildPlayer(4)],
                [buildPlayer(5), buildPlayer(6)],
                [buildPlayer(5), buildPlayer(7)],
            ],
            playerStats: {},
            history: [],
            eventTimeline: [],
        }, {
            numberOfTeams: 4,
        });

        expect(restoredState.allTeams).toHaveLength(5);
        expect(restoredState.validation.duplicates).toHaveLength(0);
        expect(restoredState.isValid).toBe(true);
        expect(restoredState.participantsCount).toBe(7);
    });

    test('countParticipants reflects 22 then 23 after late player joins', () => {
        const twentyTwoPlayers = Array.from({ length: 22 }, (_, index) => buildPlayer(index + 1));
        const teams = {
            teamA: twentyTwoPlayers.slice(0, 11),
            teamB: twentyTwoPlayers.slice(11, 22),
        };

        expect(countParticipants(teams)).toBe(22);

        teams.teamB = [...teams.teamB, buildPlayer(23)];
        expect(countParticipants(teams)).toBe(23);
    });

    test('buildTeamsForMatch keeps exact fixed team count and sends overflow to bench', () => {
        const players = Array.from({ length: 10 }, (_, index) => buildPlayer(index + 1));

        const matchTeams = buildTeamsForMatch({
            players,
            numberOfTeams: 4,
            playersPerTeam: 2,
        });

        expect(matchTeams.teams).toHaveLength(4);
        expect(matchTeams.allTeams).toHaveLength(5);
        expect(matchTeams.teams.every((team) => team.length <= 2)).toBe(true);
        expect(matchTeams.benchPlayers).toHaveLength(2);
    });

    test('bench queue includes players from non-active teams and loose bench', () => {
        const matchState = {
            numberOfTeams: 4,
            activeTeamIds: [0, 1],
            allTeams: [
                [buildPlayer(1), buildPlayer(2)],
                [buildPlayer(3), buildPlayer(4)],
                [buildPlayer(5), buildPlayer(6)],
                [buildPlayer(7), buildPlayer(8)],
                [buildPlayer(9), buildPlayer(10), buildPlayer(1)],
            ],
        };

        expect(getBenchPlayers(matchState).map((player) => player.id)).toEqual(['5', '6', '7', '8', '9', '10']);
        expect(getAvailableSubstitutes(matchState).map((player) => player.id)).toEqual(['5', '6', '7', '8', '9', '10']);
        expect(getWaitingTeams(matchState)).toHaveLength(2);
    });

    test('pre-match edit can send an active player to the outside queue and bring another one in', () => {
        const matchState = {
            numberOfTeams: 4,
            activeTeamIds: [0, 1],
            allTeams: [
                [buildPlayer(1), buildPlayer(2)],
                [buildPlayer(3), buildPlayer(4)],
                [buildPlayer(5), buildPlayer(6)],
                [buildPlayer(7), buildPlayer(8)],
                [buildPlayer(9)],
            ],
        };

        const movedToBench = movePlayerToBench({ matchState, playerId: '2' });
        expect(movedToBench.allTeams[0].map((player) => player.id)).toEqual(['1']);
        expect(movedToBench.allTeams[4].map((player) => player.id)).toEqual(['9', '2']);

        const movedIntoActive = movePlayerIntoActiveTeam({
            matchState: movedToBench,
            playerId: '5',
            targetTeamId: 'A',
        });

        expect(movedIntoActive.allTeams[0].map((player) => player.id)).toEqual(['1', '5']);
        expect(movedIntoActive.allTeams[2].map((player) => player.id)).toEqual(['6']);
        expect(validateParticipants(movedIntoActive.allTeams).isValid).toBe(true);
    });
});
