import {
    denormalizeLiveMatchFromFirestore,
    normalizeLiveMatchForFirestore,
    validateFirestoreMatchPayload,
} from './liveMatchFirestore';

const buildPlayer = (id, name = `Jogador ${id}`) => ({ id: String(id), name });

describe('liveMatchFirestore', () => {
    test('normalizes live match state to a Firestore-safe payload', () => {
        const rawState = {
            matchId: 'live-1',
            groupId: 'group-1',
            numberOfTeams: 4,
            activeTeamIds: [0, 1],
            allTeams: [
                [buildPlayer(1), buildPlayer(2)],
                [buildPlayer(3), buildPlayer(4)],
                [buildPlayer(5), buildPlayer(6)],
                [buildPlayer(7), buildPlayer(8)],
                [buildPlayer(9)],
            ],
            timeLeft: 600,
            isPaused: false,
            score: { teamA: 1, teamB: 0 },
            playerStats: {},
            history: [],
            eventTimeline: [],
            startedAt: 123456,
        };

        const firestorePayload = normalizeLiveMatchForFirestore(rawState);
        const validation = validateFirestoreMatchPayload(firestorePayload);

        expect(validation.isValid).toBe(true);
        expect(Array.isArray(firestorePayload.allTeams)).toBe(false);
        expect(firestorePayload.teams).toEqual([
            { id: 'team-a', name: 'Time A', kind: 'playing', index: 0, playerIds: ['1', '2'] },
            { id: 'team-b', name: 'Time B', kind: 'playing', index: 1, playerIds: ['3', '4'] },
            { id: 'fixed-2', name: 'Time C', kind: 'fixed', index: 2, playerIds: ['5', '6'] },
            { id: 'fixed-3', name: 'Time D', kind: 'fixed', index: 3, playerIds: ['7', '8'] },
        ]);
        expect(firestorePayload.benchQueue).toEqual(['9']);
        expect(firestorePayload.activeTeamIds).toEqual(['team-a', 'team-b']);
    });

    test('denormalizes a Firestore payload back to app state', () => {
        const firestorePayload = {
            matchId: 'live-1',
            groupId: 'group-1',
            numberOfTeams: 4,
            benchIndex: 4,
            activeTeamIds: ['team-a', 'team-b'],
            teams: [
                { id: 'team-a', name: 'Time A', kind: 'playing', index: 0, playerIds: ['1', '2'] },
                { id: 'team-b', name: 'Time B', kind: 'playing', index: 1, playerIds: ['3', '4'] },
                { id: 'fixed-2', name: 'Time C', kind: 'fixed', index: 2, playerIds: ['5', '6'] },
            ],
            benchQueue: ['9'],
            playersById: {
                1: buildPlayer(1),
                2: buildPlayer(2),
                3: buildPlayer(3),
                4: buildPlayer(4),
                5: buildPlayer(5),
                6: buildPlayer(6),
                9: buildPlayer(9),
            },
        };

        const rawState = denormalizeLiveMatchFromFirestore(firestorePayload);

        expect(rawState.activeTeamIds).toEqual([0, 1]);
        expect(rawState.allTeams[0].map((player) => player.id)).toEqual(['1', '2']);
        expect(rawState.allTeams[1].map((player) => player.id)).toEqual(['3', '4']);
        expect(rawState.allTeams[2].map((player) => player.id)).toEqual(['5', '6']);
        expect(rawState.allTeams[4].map((player) => player.id)).toEqual(['9']);
    });
});
