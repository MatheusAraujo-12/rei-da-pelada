import * as matchApi from './matchApi';
import {
    callAddLatePlayer,
    callSubstitutePlayer,
    saveLiveMatchSnapshot,
    updateMatchStats,
} from '../repositories/firebaseMatchRepository';

vi.mock('../repositories/firebaseMatchRepository', () => ({
    callAddLatePlayer: vi.fn(),
    callEditMatchStats: vi.fn(),
    callFinishMatch: vi.fn(),
    callSubstitutePlayer: vi.fn(),
    callSwapPlayersBetweenTeams: vi.fn(),
    deleteMatches: vi.fn(),
    fetchMatchesByIds: vi.fn(),
    removeLiveMatchSnapshot: vi.fn(),
    saveMatch: vi.fn(),
    saveLiveMatchSnapshot: vi.fn(),
    subscribeToLiveMatch: vi.fn(),
    subscribeToMatches: vi.fn(),
    updateMatchStats: vi.fn(),
}));

const buildFunctionsError = (code) => Object.assign(new Error(`boom: ${code}`), { code });

describe('matchApi callable fallback policy', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('a transient/network error (functions/unavailable) falls back to a direct Firestore write', async () => {
        callSubstitutePlayer.mockRejectedValue(buildFunctionsError('functions/unavailable'));
        saveLiveMatchSnapshot.mockResolvedValue({ ok: true });

        const result = await matchApi.substitutePlayer({ groupId: 'g1', matchId: 'm1' });

        expect(result).toBeNull();
    });

    test('a business rejection (functions/permission-denied) is rethrown, never masked as a fallback', async () => {
        callSubstitutePlayer.mockRejectedValue(buildFunctionsError('functions/permission-denied'));

        await expect(matchApi.substitutePlayer({ groupId: 'g1', matchId: 'm1' })).rejects.toThrow('permission-denied');
    });

    test('a validation rejection (functions/failed-precondition) on addLatePlayer is rethrown', async () => {
        callAddLatePlayer.mockRejectedValue(buildFunctionsError('functions/failed-precondition'));

        await expect(matchApi.addLatePlayer({ groupId: 'g1', matchId: 'm1' })).rejects.toThrow('failed-precondition');
    });

    test('editMatchStats falls back to a direct stats update only on transient errors', async () => {
        const { callEditMatchStats } = await import('../repositories/firebaseMatchRepository');
        callEditMatchStats.mockRejectedValue(buildFunctionsError('functions/internal'));
        updateMatchStats.mockResolvedValue({ ok: true });

        const result = await matchApi.editMatchStats({ groupId: 'g1', matchId: 'm1' });

        expect(updateMatchStats).toHaveBeenCalledTimes(1);
        expect(result).toBeNull();
    });
});
