import * as matchApi from '../../../services/api/matchApi';
import * as playerApi from '../../../services/api/playerApi';
import rebuildTeamsIfNeeded from '../utils/rebuildTeamsIfNeeded';
import { getActiveTeamIds, getAvailableSubstitutes } from '../utils/matchStateSelectors';
import validateLiveMatchState from '../utils/validateLiveMatchState';
import { buildLiveMatchSnapshot, buildTeamSlotMeta, getBenchIndex, getPlayerId } from '../utils/liveMatchState';
import { createEmptyPlayerStats } from '../utils/matchTransformers';

const appendEvent = (timeline = [], event) => ([
    ...(Array.isArray(timeline) ? timeline : []),
    {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ...event,
    },
]);

const cloneTeams = (teams = []) => (
    (Array.isArray(teams) ? teams : []).map((team) => (Array.isArray(team) ? [...team] : []))
);

const findPlayerLocation = (teams = [], playerId) => {
    const normalizedPlayerId = String(playerId);

    for (let teamIndex = 0; teamIndex < teams.length; teamIndex += 1) {
        const team = Array.isArray(teams[teamIndex]) ? teams[teamIndex] : [];
        for (let playerIndex = 0; playerIndex < team.length; playerIndex += 1) {
            const player = team[playerIndex];
            if (getPlayerId(player) === normalizedPlayerId) {
                return { teamIndex, playerIndex, player };
            }
        }
    }

    return null;
};

const removePlayerFromTeams = (teams = [], playerId) => (
    cloneTeams(teams).map((team) => team.filter((player) => getPlayerId(player) !== String(playerId)))
);

const getActiveSlotKey = (activeTeamIds = [], teamIndex) => (
    activeTeamIds[0] === teamIndex ? 'teamA' : 'teamB'
);

const normalizeLatePlayerTarget = (numberOfTeams, targetIndex) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    if (Number.isInteger(targetIndex) && targetIndex >= 0 && (targetIndex < numberOfTeams || targetIndex === benchIndex)) {
        return targetIndex;
    }
    return benchIndex;
};

const buildNextLiveState = ({
    currentState,
    groupId,
    matchId,
    nextTeams,
    nextPlayerStats,
    nextTimeline,
}) => {
    const rebuilt = rebuildTeamsIfNeeded({
        teams: nextTeams,
        numberOfTeams: currentState.numberOfTeams,
    });

    const next=validateLiveMatchState(buildLiveMatchSnapshot({
        groupId,
        matchId,
        numberOfTeams: currentState.numberOfTeams,
        allTeams: rebuilt.allTeams,
        activeTeamIds: currentState.activeTeamIds,
        timeLeft: currentState.timeLeft,
        isPaused: currentState.isPaused,
        score: currentState.score,
        playerStats: nextPlayerStats,
        history: currentState.history,
        eventTimeline: nextTimeline,
        startedAt: currentState.startedAt,
        timeLeftUpdatedAt: currentState.timeLeftUpdatedAt,
    }), {
        groupId,
        matchId,
        numberOfTeams: currentState.numberOfTeams,
    });
    return {...next, revision:currentState.revision};
};

const resolveCurrentState = ({ groupId, matchId, liveMatchState }) => {
    const currentState = validateLiveMatchState(liveMatchState, {
        groupId,
        matchId,
        numberOfTeams: liveMatchState?.numberOfTeams,
        activeTeamIds: liveMatchState?.activeTeamIds,
    });

    if (!currentState) {
        throw new Error('Estado da partida invalido.');
    }

    return currentState;
};

export const substituteFromBench = async ({
    groupId,
    matchId,
    liveMatchState,
    fromPlayerId,
    toPlayerId,
    minute = 0,
}) => {
    const currentState = resolveCurrentState({ groupId, matchId, liveMatchState });
    const activeTeamIds = getActiveTeamIds(currentState);
    const playerOutLocation = findPlayerLocation(currentState.allTeams, fromPlayerId);
    const playerInLocation = findPlayerLocation(currentState.allTeams, toPlayerId);
    const availableSubstitutes = getAvailableSubstitutes(currentState);

    if (!playerOutLocation || !activeTeamIds.includes(playerOutLocation.teamIndex)) {
        throw new Error('O jogador que sai precisa estar em um dos times ativos.');
    }

    if (!playerInLocation || activeTeamIds.includes(playerInLocation.teamIndex)) {
        throw new Error('Na substituicao comum, o jogador que entra precisa vir da fila de fora.');
    }

    if (!availableSubstitutes.some((player) => getPlayerId(player) === String(toPlayerId))) {
        throw new Error('O jogador selecionado nao esta disponivel na fila de fora para substituicao.');
    }

    const nextTeams = cloneTeams(currentState.allTeams);
    const playerOut = playerOutLocation.player;
    const playerIn = playerInLocation.player;

    nextTeams[playerOutLocation.teamIndex][playerOutLocation.playerIndex] = playerIn;
    // Preserve the exact waiting-team or bench position of the incoming player.
    nextTeams[playerInLocation.teamIndex][playerInLocation.playerIndex] = playerOut;

    const nextTimeline = appendEvent(currentState.eventTimeline, {
        type: 'substitution',
        minute,
        teamKey: getActiveSlotKey(activeTeamIds, playerOutLocation.teamIndex),
        sourceTeamIndex: playerInLocation.teamIndex,
        playerOutId: String(fromPlayerId),
        playerInId: String(toPlayerId),
        playerOutName: playerOut?.name || 'Jogador',
        playerInName: playerIn?.name || 'Jogador',
    });

    const nextState = buildNextLiveState({
        currentState,
        groupId,
        matchId,
        nextTeams,
        nextPlayerStats: currentState.playerStats,
        nextTimeline,
    });

    const callableResult = await matchApi.substitutePlayer({
        groupId,
        matchId,
        fromPlayerId,
        toPlayerId,
        minute,
        liveMatchState: currentState,
    });

    if (!callableResult) {
        try {
            const saved=await matchApi.syncLiveMatch({ groupId, matchId, liveMatchState: nextState });
            if(Number.isInteger(saved?.revision)) nextState.revision=saved.revision;
        } catch (error) {
            throw new Error(`Substituicao nao foi salva (servidor e fallback falharam): ${error.message}`);
        }
    }

    return callableResult?.liveMatch ? (validateLiveMatchState(callableResult.liveMatch, { groupId, matchId }) || nextState) : nextState;
};

export const substitutePlayer = substituteFromBench;

export const swapPlayersBetweenTeams = async ({
    groupId,
    matchId,
    liveMatchState,
    playerAId,
    playerBId,
    minute = 0,
}) => {
    const currentState = resolveCurrentState({ groupId, matchId, liveMatchState });
    const activeTeamIds = getActiveTeamIds(currentState);
    const playerALocation = findPlayerLocation(currentState.allTeams, playerAId);
    const playerBLocation = findPlayerLocation(currentState.allTeams, playerBId);

    if (!playerALocation || !playerBLocation) {
        throw new Error('Os dois jogadores precisam existir na partida.');
    }

    if (!activeTeamIds.includes(playerALocation.teamIndex) || !activeTeamIds.includes(playerBLocation.teamIndex)) {
        throw new Error('A troca entre times so pode acontecer entre jogadores ativos.');
    }

    if (playerALocation.teamIndex === playerBLocation.teamIndex) {
        throw new Error('A troca entre times exige jogadores de times diferentes.');
    }

    const nextTeams = cloneTeams(currentState.allTeams);
    nextTeams[playerALocation.teamIndex][playerALocation.playerIndex] = playerBLocation.player;
    nextTeams[playerBLocation.teamIndex][playerBLocation.playerIndex] = playerALocation.player;

    const nextTimeline = appendEvent(currentState.eventTimeline, {
        type: 'teamSwap',
        minute,
        playerAId: String(playerAId),
        playerBId: String(playerBId),
        playerAName: playerALocation.player?.name || 'Jogador',
        playerBName: playerBLocation.player?.name || 'Jogador',
        teamAKey: getActiveSlotKey(activeTeamIds, playerALocation.teamIndex),
        teamBKey: getActiveSlotKey(activeTeamIds, playerBLocation.teamIndex),
    });

    const nextState = buildNextLiveState({
        currentState,
        groupId,
        matchId,
        nextTeams,
        nextPlayerStats: currentState.playerStats,
        nextTimeline,
    });

    const callableResult = await matchApi.swapPlayersBetweenTeams({
        groupId,
        matchId,
        playerAId,
        playerBId,
        minute,
        liveMatchState: currentState,
    });

    if (!callableResult) {
        try {
            const saved=await matchApi.syncLiveMatch({ groupId, matchId, liveMatchState: nextState });
            if(Number.isInteger(saved?.revision)) nextState.revision=saved.revision;
        } catch (error) {
            throw new Error(`Troca de times nao foi salva (servidor e fallback falharam): ${error.message}`);
        }
    }

    return callableResult?.liveMatch ? (validateLiveMatchState(callableResult.liveMatch, { groupId, matchId }) || nextState) : nextState;
};

export const addLatePlayer = async ({
    groupId,
    matchId,
    liveMatchState,
    playerId,
    playerData,
    targetIndex,
    userId,
    minute = 0,
}) => {
    const currentState = resolveCurrentState({ groupId, matchId, liveMatchState });

    let resolvedPlayer = null;

    if (playerId) {
        resolvedPlayer = await playerApi.getGroupPlayer({ groupId, playerId });
    } else if (playerData) {
        resolvedPlayer = await playerApi.createQuickGroupPlayer({
            userId,
            groupId,
            playerData: {
                age: Number(playerData.age || 18),
                position: playerData.position || 'Linha',
                detailedPosition: playerData.position === 'Goleiro' ? null : (playerData.detailedPosition || 'Meio-Campo'),
                preferredFoot: playerData.preferredFoot || 'Direita',
                preferredSide: playerData.preferredSide || 'Qualquer',
                selfOverall: playerData.position === 'Goleiro'
                    ? { reflexo: 50, posicionamento: 50, lancamento: 50, folego: 50, reposicao: 50, habilidade: 50, impulsao: 50 }
                    : { finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50 },
                progression: { matchesPlayed: 0 },
                name: playerData.name,
            },
        });
    }

    if (!resolvedPlayer?.id) {
        throw new Error('Nao foi possivel resolver o jogador para entrada tardia.');
    }

    const benchIndex = getBenchIndex(currentState.numberOfTeams);
    const safeTargetIndex = normalizeLatePlayerTarget(currentState.numberOfTeams, targetIndex);
    const nextTeams = removePlayerFromTeams(currentState.allTeams, resolvedPlayer.id);

    while (nextTeams.length <= benchIndex) {
        nextTeams.push([]);
    }

    if (!(nextTeams[safeTargetIndex] || []).some((player) => getPlayerId(player) === resolvedPlayer.id)) {
        nextTeams[safeTargetIndex] = [...(nextTeams[safeTargetIndex] || []), resolvedPlayer];
    }

    const nextPlayerStats = {
        ...currentState.playerStats,
        [resolvedPlayer.id]: currentState.playerStats?.[resolvedPlayer.id] || {
            ...createEmptyPlayerStats(),
            name: resolvedPlayer.name,
        },
    };

    const targetMeta = buildTeamSlotMeta(safeTargetIndex, currentState.numberOfTeams);
    const nextTimeline = appendEvent(currentState.eventTimeline, {
        type: 'latePlayer',
        minute,
        teamKey: targetMeta.teamId,
        playerId: resolvedPlayer.id,
        playerName: resolvedPlayer.name,
        targetLabel: targetMeta.label,
    });

    const nextState = buildNextLiveState({
        currentState,
        groupId,
        matchId,
        nextTeams,
        nextPlayerStats,
        nextTimeline,
    });

    const callableResult = await matchApi.addLatePlayer({
        groupId,
        matchId,
        playerId: resolvedPlayer.id,
        playerData: resolvedPlayer,
        targetIndex: safeTargetIndex,
        liveMatchState: currentState,
    });

    if (!callableResult) {
        try {
            const saved=await matchApi.syncLiveMatch({ groupId, matchId, liveMatchState: nextState });
            if(Number.isInteger(saved?.revision)) nextState.revision=saved.revision;
        } catch (error) {
            throw new Error(`Entrada tardia nao foi salva (servidor e fallback falharam): ${error.message}`);
        }
    }

    return {
        liveMatchState: callableResult?.liveMatch ? (validateLiveMatchState(callableResult.liveMatch, { groupId, matchId }) || nextState) : nextState,
        player: resolvedPlayer,
    };
};
