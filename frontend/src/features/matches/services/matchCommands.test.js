import * as matchApi from '../../../services/api/matchApi';
import * as playerApi from '../../../services/api/playerApi';
import { substituteFromBench, swapPlayersBetweenTeams, addLatePlayer } from './matchCommands';

vi.mock('../../../services/api/matchApi', () => ({
    addLatePlayer: vi.fn(),
    substitutePlayer: vi.fn(),
    swapPlayersBetweenTeams: vi.fn(),
    syncLiveMatch: vi.fn(),
}));

vi.mock('../../../services/api/playerApi', () => ({
    getGroupPlayer: vi.fn(),
    createQuickGroupPlayer: vi.fn(),
}));

const buildPlayer = (id, name = `Jogador ${id}`) => ({ id: String(id), name });

const buildLiveState = () => ({
    groupId: 'group-1',
    matchId: 'live-1',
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
    score: { teamA: 0, teamB: 0 },
    playerStats: {},
    history: [],
    eventTimeline: [],
    startedAt: Date.now(),
});

describe('matchCommands', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        matchApi.substitutePlayer.mockResolvedValue(null);
        matchApi.swapPlayersBetweenTeams.mockResolvedValue(null);
        matchApi.syncLiveMatch.mockResolvedValue({ ok: true });
    });

    describe('substituteFromBench', () => {
        test('substitui jogador do time de fora sem alterar a ordem da fila', async () => {
            const nextState = await substituteFromBench({
                groupId: 'group-1',
                matchId: 'live-1',
                fromPlayerId: '1',
                toPlayerId: '5',
                minute: 3,
                liveMatchState: buildLiveState(),
            });

            expect(nextState.allTeams[0].map((player) => player.id)).toEqual(['5', '2']);
            expect(nextState.allTeams[2].map((player) => player.id)).toEqual(['1', '6']);
            expect(nextState.allTeams[4].map((player) => player.id)).toEqual(['9']);
            expect(new Set(nextState.allTeams.flat().map((player) => player.id)).size).toBe(9);
            expect(matchApi.substitutePlayer).toHaveBeenCalledTimes(1);
            expect(matchApi.syncLiveMatch).toHaveBeenCalledTimes(1);
        });

        test('mantem a posicao exata do reserva avulso e os demais times intactos', async () => {
            const state = buildLiveState();
            state.allTeams[4].push(buildPlayer(10));
            const next = await substituteFromBench({ groupId: 'group-1', matchId: 'live-1', liveMatchState: state, fromPlayerId: '3', toPlayerId: '9' });
            expect(next.allTeams[1].map(p => p.id)).toEqual(['9', '4']);
            expect(next.allTeams[4].map(p => p.id)).toEqual(['3', '10']);
            expect(next.allTeams[2].map(p => p.id)).toEqual(['5', '6']);
            expect(new Set(next.allTeams.flat().map(p => p.id)).size).toBe(10);
        });
        test('lança erro quando Cloud Function e fallback falham', async () => {
            matchApi.syncLiveMatch.mockRejectedValue(new Error('Firestore indisponivel'));

            await expect(
                substituteFromBench({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    fromPlayerId: '1',
                    toPlayerId: '5',
                    minute: 0,
                    liveMatchState: buildLiveState(),
                }),
            ).rejects.toThrow('Substituicao nao foi salva');
        });

        test('não chama syncLiveMatch quando Cloud Function tem sucesso', async () => {
            matchApi.substitutePlayer.mockResolvedValue({ ok: true });

            await substituteFromBench({
                groupId: 'group-1',
                matchId: 'live-1',
                fromPlayerId: '1',
                toPlayerId: '5',
                minute: 0,
                liveMatchState: buildLiveState(),
            });

            expect(matchApi.syncLiveMatch).not.toHaveBeenCalled();
        });

        test('lança erro quando jogador que sai não está em time ativo', async () => {
            await expect(
                substituteFromBench({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    fromPlayerId: '9',
                    toPlayerId: '5',
                    minute: 0,
                    liveMatchState: buildLiveState(),
                }),
            ).rejects.toThrow();
        });
    });

    describe('swapPlayersBetweenTeams', () => {
        test('troca jogadores de times ativos diferentes', async () => {
            const nextState = await swapPlayersBetweenTeams({
                groupId: 'group-1',
                matchId: 'live-1',
                playerAId: '1',
                playerBId: '3',
                minute: 5,
                liveMatchState: buildLiveState(),
            });

            expect(nextState.allTeams[0].map((player) => player.id)).toEqual(['3', '2']);
            expect(nextState.allTeams[1].map((player) => player.id)).toEqual(['1', '4']);
            expect(nextState.allTeams[2].map((player) => player.id)).toEqual(['5', '6']);
            expect(nextState.allTeams[4].map((player) => player.id)).toEqual(['9']);
            expect(matchApi.swapPlayersBetweenTeams).toHaveBeenCalledTimes(1);
            expect(matchApi.syncLiveMatch).toHaveBeenCalledTimes(1);
        });

        test('lança erro quando Cloud Function e fallback falham', async () => {
            matchApi.syncLiveMatch.mockRejectedValue(new Error('Firestore indisponivel'));

            await expect(
                swapPlayersBetweenTeams({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    playerAId: '1',
                    playerBId: '3',
                    minute: 0,
                    liveMatchState: buildLiveState(),
                }),
            ).rejects.toThrow('Troca de times nao foi salva');
        });

        test('lança erro quando os dois jogadores estão no mesmo time', async () => {
            await expect(
                swapPlayersBetweenTeams({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    playerAId: '1',
                    playerBId: '2',
                    minute: 0,
                    liveMatchState: buildLiveState(),
                }),
            ).rejects.toThrow();
        });
    });

    describe('addLatePlayer', () => {
        test('adiciona jogador existente ao banco quando targetIndex é omitido', async () => {
            const existingPlayer = buildPlayer(99, 'Tardio');
            playerApi.getGroupPlayer.mockResolvedValue(existingPlayer);
            matchApi.addLatePlayer.mockResolvedValue({ ok: true });

            const result = await addLatePlayer({
                groupId: 'group-1',
                matchId: 'live-1',
                liveMatchState: buildLiveState(),
                playerId: '99',
            });

            expect(result.player.id).toBe('99');
            const allPlayerIds = result.liveMatchState.allTeams.flat().map((pl) => pl.id);
            expect(allPlayerIds).toContain('99');
            expect(matchApi.addLatePlayer).toHaveBeenCalledTimes(1);
        });

        test('lança erro quando jogador não pode ser resolvido', async () => {
            playerApi.getGroupPlayer.mockResolvedValue(null);

            await expect(
                addLatePlayer({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    liveMatchState: buildLiveState(),
                    playerId: 'inexistente',
                }),
            ).rejects.toThrow('Nao foi possivel resolver o jogador');
        });

        test('usa fallback quando Cloud Function falha', async () => {
            const existingPlayer = buildPlayer(99, 'Tardio');
            playerApi.getGroupPlayer.mockResolvedValue(existingPlayer);
            matchApi.addLatePlayer.mockResolvedValue(null);

            await addLatePlayer({
                groupId: 'group-1',
                matchId: 'live-1',
                liveMatchState: buildLiveState(),
                playerId: '99',
            });

            expect(matchApi.syncLiveMatch).toHaveBeenCalledTimes(1);
        });

        test('lança erro quando Cloud Function e fallback falham', async () => {
            const existingPlayer = buildPlayer(99, 'Tardio');
            playerApi.getGroupPlayer.mockResolvedValue(existingPlayer);
            matchApi.addLatePlayer.mockResolvedValue(null);
            matchApi.syncLiveMatch.mockRejectedValue(new Error('Firestore indisponivel'));

            await expect(
                addLatePlayer({
                    groupId: 'group-1',
                    matchId: 'live-1',
                    liveMatchState: buildLiveState(),
                    playerId: '99',
                }),
            ).rejects.toThrow('Entrada tardia nao foi salva');
        });
    });
});

test('substituicao usa estado confirmado do servidor, nao recria evento local', async () => {
    const state=buildLiveState();
    const remote={...state,allTeams:[[state.allTeams[2][0],state.allTeams[0][1]],state.allTeams[1],[state.allTeams[0][0],state.allTeams[2][1]],state.allTeams[3],state.allTeams[4]],eventTimeline:[{id:'server-event',type:'substitution',playerOutId:'1',playerInId:'5',teamKey:'teamA'}],score:{teamA:2,teamB:0}};
    matchApi.substitutePlayer.mockResolvedValue({ok:true,liveMatch:remote});
    const result=await substituteFromBench({groupId:'group-1',matchId:'live-1',liveMatchState:state,fromPlayerId:'1',toPlayerId:'5'});
    expect(result.eventTimeline[0].id).toBe('server-event');
    expect(result.score).toEqual({teamA:2,teamB:0});
});
