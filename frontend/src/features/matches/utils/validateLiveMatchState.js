import rebuildTeamsIfNeeded from './rebuildTeamsIfNeeded';
import { denormalizeLiveMatchFromFirestore } from './liveMatchFirestore';
import { createEmptyPlayerStats, fillPlayerStats } from './matchTransformers';
import { getBenchQueue, getPlayersOutsideCurrentGame } from './matchStateSelectors';
import { normalizeActiveTeamIds } from './liveMatchState';
import validateActiveTeams from './validateActiveTeams';
import validateBenchQueue from './validateBenchQueue';

const normalizeStartedAt = (startedAt) => {
    if (typeof startedAt === 'number' && Number.isFinite(startedAt)) return startedAt;
    if (typeof startedAt === 'string') {
        const parsed = Date.parse(startedAt);
        return Number.isFinite(parsed) ? parsed : null;
    }
    if (startedAt && typeof startedAt === 'object' && Number.isFinite(startedAt.seconds)) {
        return startedAt.seconds * 1000;
    }
    return null;
};

export const validateLiveMatchState = (state, options = {}) => {
    if (!state || typeof state !== 'object') return null;
    const sourceState = denormalizeLiveMatchFromFirestore(state) || state;
    if (options.groupId && sourceState.groupId && options.groupId !== sourceState.groupId) return null;
    if (options.matchId && sourceState.matchId && options.matchId !== sourceState.matchId) return null;

    const numberOfTeams = Math.max(2, Number(sourceState.numberOfTeams ?? options.numberOfTeams) || 2);
    const rebuiltState = rebuildTeamsIfNeeded({
        teams: sourceState.allTeams || sourceState.teams,
        teamSlots: sourceState.teamSlots,
        fallbackTeams: options.fallbackTeams,
        numberOfTeams,
        expectedSlots: sourceState.expectedSlots,
    });

    const isPaused = Boolean(sourceState.isPaused);
    let timeLeftUpdatedAt = normalizeStartedAt(sourceState.timeLeftUpdatedAt) ?? Date.now();
    let restoredTimeLeft = Number(sourceState.timeLeft ?? options.initialDurationSec);
    // O worker/setInterval fica congelado enquanto o app está em segundo plano
    // (aba oculta ou app Android minimizado). Ao restaurar o estado, recalculamos
    // o tempo restante com base no relógio real em vez de retomar do valor salvo,
    // que pode estar desatualizado em vários minutos.
    if (!options.preserveClockAnchor && !isPaused && Number.isFinite(restoredTimeLeft)) {
        const elapsedSec = Math.max(0, Math.floor((Date.now() - timeLeftUpdatedAt) / 1000));
        restoredTimeLeft = Math.max(0, restoredTimeLeft - elapsedSec);
        timeLeftUpdatedAt += elapsedSec * 1000;
    }

    const normalized = {
        matchId: sourceState.matchId || options.matchId || null,
        groupId: sourceState.groupId || options.groupId || null,
        revision: Number.isInteger(sourceState.revision) ? sourceState.revision : null,
        numberOfTeams,
        activeTeamIds: normalizeActiveTeamIds(sourceState.activeTeamIds ?? options.activeTeamIds, numberOfTeams),
        benchIndex: rebuiltState.benchIndex,
        expectedSlots: rebuiltState.teamSlots.length,
        teamSlots: rebuiltState.teamSlots,
        allTeams: rebuiltState.allTeams,
        timeLeft: restoredTimeLeft,
        timeLeftUpdatedAt,
        isPaused: isPaused || (!options.preserveClockAnchor && restoredTimeLeft <= 0),
        score: {
            teamA: Number(sourceState.score?.teamA || 0),
            teamB: Number(sourceState.score?.teamB || 0),
        },
        playerStats: {},
        history: Array.isArray(sourceState.history) ? sourceState.history : [],
        eventTimeline: Array.isArray(sourceState.eventTimeline) ? sourceState.eventTimeline : [],
        startedAt: normalizeStartedAt(sourceState.startedAt) || Date.now(),
        participantsCount: rebuiltState.validation.count,
        validation: rebuiltState.validation,
        activeTeams: null,
        benchQueue: [],
        playersOutsideCurrentGame: [],
        isValid: rebuiltState.isValid,
    };

    if (!Number.isFinite(normalized.timeLeft)) return null;

    Object.entries(sourceState.playerStats || {}).forEach(([playerId, stats]) => {
        normalized.playerStats[playerId] = fillPlayerStats(stats);
    });

    rebuiltState.validation.playerIds.forEach((playerId) => {
        if (!normalized.playerStats[playerId]) {
            normalized.playerStats[playerId] = createEmptyPlayerStats();
        }
    });

    const activeTeamValidation = validateActiveTeams(normalized);
    const benchQueueValidation = validateBenchQueue(normalized);

    normalized.activeTeamIds = activeTeamValidation.activeTeamIds;
    normalized.activeTeams = activeTeamValidation;
    normalized.benchQueue = getBenchQueue(normalized);
    normalized.playersOutsideCurrentGame = getPlayersOutsideCurrentGame(normalized);
    normalized.validation = {
        ...rebuiltState.validation,
        activeTeams: activeTeamValidation,
        benchQueue: benchQueueValidation,
    };
    normalized.isValid = rebuiltState.isValid && activeTeamValidation.isValid && benchQueueValidation.isValid;

    return normalized;
};

export default validateLiveMatchState;
