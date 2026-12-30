import rebuildTeamsIfNeeded from './rebuildTeamsIfNeeded';
import {
    buildTeamSlotMeta,
    getBenchIndex,
    getPlayerId,
    normalizeActiveTeamIds,
    normalizeParticipant,
} from './liveMatchState';

const isPlainObject = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value));

const toPlayerMap = (playersById = {}) => Object.entries(playersById || {}).reduce((accumulator, [playerId, player]) => {
    const normalizedPlayer = normalizeParticipant({ ...player, id: playerId });
    if (!normalizedPlayer?.id) return accumulator;
    return {
        ...accumulator,
        [normalizedPlayer.id]: normalizedPlayer,
    };
}, {});

const buildPlayersById = (teams = [], existingPlayersById = {}) => {
    const baseMap = toPlayerMap(existingPlayersById);
    const nextMap = { ...baseMap };

    (Array.isArray(teams) ? teams : []).forEach((team) => {
        (Array.isArray(team) ? team : []).forEach((player) => {
            const normalizedPlayer = normalizeParticipant(player);
            if (!normalizedPlayer?.id) return;
            nextMap[normalizedPlayer.id] = normalizedPlayer;
        });
    });

    return nextMap;
};

const normalizeBenchQueue = (teams = [], benchIndex) => (
    (Array.isArray(teams?.[benchIndex]) ? teams[benchIndex] : [])
        .map((player) => getPlayerId(player))
        .filter(Boolean)
);

const hasNestedArray = (value) => (
    Array.isArray(value) && value.some((entry) => Array.isArray(entry))
);

export const normalizeLiveMatchForFirestore = (matchState = {}) => {
    const numberOfTeams = Math.max(2, Number(matchState.numberOfTeams) || 2);
    const activeTeamIds = normalizeActiveTeamIds(matchState.activeTeamIds, numberOfTeams);
    const rebuiltState = rebuildTeamsIfNeeded({
        teams: matchState.allTeams || matchState.teams,
        teamSlots: matchState.teamSlots,
        fallbackTeams: [],
        numberOfTeams,
        expectedSlots: matchState.expectedSlots,
    });
    const benchIndex = rebuiltState.benchIndex;
    const allTeams = rebuiltState.allTeams;
    const playersById = buildPlayersById(allTeams, matchState.playersById);
    const teams = allTeams.reduce((accumulator, teamPlayers, index) => {
        if (index === benchIndex) return accumulator;
        if (index >= numberOfTeams && (!Array.isArray(teamPlayers) || teamPlayers.length === 0)) return accumulator;

        const meta = buildTeamSlotMeta(index, numberOfTeams);
        return [
            ...accumulator,
            {
                id: meta.teamId,
                name: meta.label,
                kind: meta.kind,
                index,
                playerIds: (Array.isArray(teamPlayers) ? teamPlayers : [])
                    .map((player) => getPlayerId(player))
                    .filter(Boolean),
            },
        ];
    }, []);

    return {
        matchId: matchState.matchId || null,
        groupId: matchState.groupId || null,
        status: matchState.status || 'live',
        stateVersion: 2,
        numberOfTeams,
        benchIndex,
        activeTeamIds: activeTeamIds.map((teamIndex) => {
            const teamMeta = buildTeamSlotMeta(teamIndex, numberOfTeams);
            return teamMeta.teamId;
        }),
        teams,
        benchQueue: normalizeBenchQueue(allTeams, benchIndex),
        playersById,
        timeLeft: Number(matchState.timeLeft || 0),
        timeLeftUpdatedAt: Number(matchState.timeLeftUpdatedAt) || Date.now(),
        snapshotUpdatedAt: Number(matchState.snapshotUpdatedAt) || 0,
        revision: Number.isInteger(matchState.revision) ? matchState.revision : null,
        isPaused: Boolean(matchState.isPaused),
        score: {
            teamA: Number(matchState.score?.teamA || 0),
            teamB: Number(matchState.score?.teamB || 0),
        },
        playerStats: isPlainObject(matchState.playerStats) ? matchState.playerStats : {},
        history: Array.isArray(matchState.history) ? matchState.history : [],
        eventTimeline: Array.isArray(matchState.eventTimeline) ? matchState.eventTimeline : [],
        startedAt: matchState.startedAt || null,
        participantsCount: rebuiltState.validation.count,
    };
};

export const denormalizeLiveMatchFromFirestore = (payload = {}) => {
    if (!payload || typeof payload !== 'object') return null;
    if (!Array.isArray(payload.teams) || !isPlainObject(payload.playersById)) return payload;

    const numberOfTeams = Math.max(2, Number(payload.numberOfTeams) || 2);
    const benchIndex = Number.isInteger(payload.benchIndex) ? payload.benchIndex : getBenchIndex(numberOfTeams);
    const teamEntries = [...payload.teams].sort((left, right) => (Number(left?.index) || 0) - (Number(right?.index) || 0));
    const highestIndex = teamEntries.reduce((currentMax, teamEntry) => (
        Math.max(currentMax, Number(teamEntry?.index) || 0)
    ), benchIndex);
    const playersById = toPlayerMap(payload.playersById);
    const allTeams = Array.from({ length: highestIndex + 1 }, () => []);

    teamEntries.forEach((teamEntry) => {
        const index = Number(teamEntry?.index);
        if (!Number.isInteger(index) || index < 0) return;
        allTeams[index] = (Array.isArray(teamEntry?.playerIds) ? teamEntry.playerIds : [])
            .map((playerId) => playersById[String(playerId)] || null)
            .filter(Boolean);
    });

    allTeams[benchIndex] = (Array.isArray(payload.benchQueue) ? payload.benchQueue : [])
        .map((playerId) => playersById[String(playerId)] || null)
        .filter(Boolean);

    const activeTeamIds = (Array.isArray(payload.activeTeamIds) ? payload.activeTeamIds : [])
        .map((teamId) => teamEntries.find((teamEntry) => teamEntry?.id === teamId))
        .filter(Boolean)
        .map((teamEntry) => Number(teamEntry.index));

    return {
        ...payload,
        activeTeamIds: normalizeActiveTeamIds(activeTeamIds, numberOfTeams),
        allTeams,
    };
};

export const validateFirestoreMatchPayload = (payload = {}) => {
    const teams = Array.isArray(payload.teams) ? payload.teams : [];
    const benchQueue = Array.isArray(payload.benchQueue) ? payload.benchQueue : [];
    const teamIds = new Set();
    const activeTeamIds = Array.isArray(payload.activeTeamIds) ? payload.activeTeamIds : [];
    const seenPlayers = new Map();
    const duplicates = [];

    const nestedArrays = [];
    if (hasNestedArray(benchQueue)) nestedArrays.push('benchQueue');

    teams.forEach((team, teamIndex) => {
        if (Array.isArray(team)) nestedArrays.push(`teams[${teamIndex}]`);
        if (hasNestedArray(team?.playerIds)) nestedArrays.push(`teams[${teamIndex}].playerIds`);
        if (team?.id) teamIds.add(team.id);

        (Array.isArray(team?.playerIds) ? team.playerIds : []).forEach((playerId, playerIndex) => {
            const normalizedPlayerId = String(playerId);
            const previous = seenPlayers.get(normalizedPlayerId);
            if (previous) {
                duplicates.push({
                    playerId: normalizedPlayerId,
                    firstLocation: previous,
                    duplicateLocation: { type: 'team', teamIndex, playerIndex },
                });
                return;
            }
            seenPlayers.set(normalizedPlayerId, { type: 'team', teamIndex, playerIndex });
        });
    });

    benchQueue.forEach((playerId, playerIndex) => {
        const normalizedPlayerId = String(playerId);
        const previous = seenPlayers.get(normalizedPlayerId);
        if (previous) {
            duplicates.push({
                playerId: normalizedPlayerId,
                firstLocation: previous,
                duplicateLocation: { type: 'benchQueue', playerIndex },
            });
            return;
        }
        seenPlayers.set(normalizedPlayerId, { type: 'benchQueue', playerIndex });
    });

    const invalidActiveTeamIds = activeTeamIds.filter((teamId) => !teamIds.has(teamId));

    return {
        isValid: nestedArrays.length === 0 && duplicates.length === 0 && invalidActiveTeamIds.length === 0,
        duplicates,
        invalidActiveTeamIds,
        nestedArrays,
    };
};

export const getLiveMatchPersistenceSignature = (matchState = {}) => {
    const payload = normalizeLiveMatchForFirestore(matchState);
    const { matchId, groupId, teams, activeTeamIds, benchQueue, playersById, timeLeft, isPaused, score, playerStats, history, eventTimeline, startedAt } = payload;

    return JSON.stringify({
        matchId,
        groupId,
        teams,
        activeTeamIds,
        benchQueue,
        playersById,
        clock: isPaused ? timeLeft : payload.timeLeftUpdatedAt + timeLeft * 1000,
        isPaused,
        score,
        playerStats,
        history,
        eventTimeline,
        startedAt,
    });
};

const liveMatchFirestore = {
    denormalizeLiveMatchFromFirestore,
    getLiveMatchPersistenceSignature,
    normalizeLiveMatchForFirestore,
    validateFirestoreMatchPayload,
};

export default liveMatchFirestore;
