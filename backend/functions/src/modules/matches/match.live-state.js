const INVALID_PLAYER_FLAGS = ['placeholder', 'isPlaceholder', 'removed', 'isRemoved', 'deleted', 'isDeleted'];

const getBenchIndex = (numberOfTeams = 2) => Math.max(2, Number(numberOfTeams) || 2);

const normalizeActiveTeamIds = (activeTeamIds, numberOfTeams = 2) => {
    const totalTeams = Math.max(2, Number(numberOfTeams) || 2);
    const normalized = (Array.isArray(activeTeamIds) ? activeTeamIds : [])
        .map((teamIndex) => Number(teamIndex))
        .filter((teamIndex, index, source) => (
            Number.isInteger(teamIndex)
            && teamIndex >= 0
            && teamIndex < totalTeams
            && source.indexOf(teamIndex) === index
        ));

    if (normalized.length >= 2) return normalized.slice(0, 2);
    return [0, 1].filter((teamIndex) => teamIndex < totalTeams);
};

const buildTeamMeta = (index, numberOfTeams = 2) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    if (index === 0) return { teamId: 'team-a', label: 'Time A', kind: 'playing' };
    if (index === 1) return { teamId: 'team-b', label: 'Time B', kind: 'playing' };
    if (index === benchIndex) return { teamId: 'bench', label: 'Reservas', kind: 'bench' };
    if (index < benchIndex) return { teamId: `fixed-${index}`, label: `Time ${String.fromCharCode(65 + index)}`, kind: 'fixed' };
    return { teamId: `queue-${index - benchIndex}`, label: `Fila ${index - benchIndex}`, kind: 'queue' };
};

const getPlayerId = (player) => {
    const value = player?.id ?? player?.playerId ?? null;
    return value == null ? null : String(value);
};

const sanitizePlayer = (player) => {
    const playerId = getPlayerId(player);
    if (!player || !playerId) return null;
    if (INVALID_PLAYER_FLAGS.some((flag) => Boolean(player?.[flag]))) return null;
    return { ...player, id: playerId };
};

const sanitizeAllTeams = (teams = [], numberOfTeams = 2) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    const safeTeams = Array.isArray(teams) ? teams : [];
    const length = Math.max(benchIndex + 1, safeTeams.length);
    const seen = new Set();

    return Array.from({ length }, (_, index) => {
        const team = Array.isArray(safeTeams[index]) ? safeTeams[index] : [];
        return team.reduce((accumulator, player) => {
            const normalizedPlayer = sanitizePlayer(player);
            if (!normalizedPlayer?.id || seen.has(normalizedPlayer.id)) return accumulator;
            seen.add(normalizedPlayer.id);
            return [...accumulator, normalizedPlayer];
        }, []);
    });
};

const buildPlayersById = (teams = [], playersById = {}) => {
    const nextMap = Object.entries(playersById || {}).reduce((accumulator, [playerId, player]) => {
        const normalizedPlayer = sanitizePlayer({ ...player, id: playerId });
        if (!normalizedPlayer?.id) return accumulator;
        return { ...accumulator, [normalizedPlayer.id]: normalizedPlayer };
    }, {});

    teams.forEach((team) => {
        team.forEach((player) => {
            const normalizedPlayer = sanitizePlayer(player);
            if (!normalizedPlayer?.id) return;
            nextMap[normalizedPlayer.id] = normalizedPlayer;
        });
    });

    return nextMap;
};

const hasNestedArray = (value) => Array.isArray(value) && value.some((entry) => Array.isArray(entry));

const normalizeLiveMatchForFirestore = (liveState = {}) => {
    const numberOfTeams = Math.max(2, Number(liveState.numberOfTeams) || 2);
    const activeTeamIds = normalizeActiveTeamIds(liveState.activeTeamIds, numberOfTeams);
    const allTeams = sanitizeAllTeams(liveState.allTeams || liveState.teams || [], numberOfTeams);
    const benchIndex = getBenchIndex(numberOfTeams);
    const playersById = buildPlayersById(allTeams, liveState.playersById);
    const teams = allTeams.reduce((accumulator, teamPlayers, index) => {
        if (index === benchIndex) return accumulator;
        if (index >= numberOfTeams && teamPlayers.length === 0) return accumulator;

        const meta = buildTeamMeta(index, numberOfTeams);
        return [
            ...accumulator,
            {
                id: meta.teamId,
                name: meta.label,
                kind: meta.kind,
                index,
                playerIds: teamPlayers.map((player) => player.id),
            },
        ];
    }, []);

    return {
        matchId: liveState.matchId || null,
        groupId: liveState.groupId || null,
        status: liveState.status || 'live',
        stateVersion: 2,
        numberOfTeams,
        benchIndex,
        activeTeamIds: activeTeamIds.map((teamIndex) => buildTeamMeta(teamIndex, numberOfTeams).teamId),
        teams,
        benchQueue: (allTeams[benchIndex] || []).map((player) => player.id),
        playersById,
        timeLeft: Number(liveState.timeLeft || 0),
        timeLeftUpdatedAt: Number(liveState.timeLeftUpdatedAt) || Date.now(),
        snapshotUpdatedAt: Number(liveState.snapshotUpdatedAt) || 0,
        revision: Number.isInteger(liveState.revision) ? liveState.revision : null,
        isPaused: Boolean(liveState.isPaused),
        score: {
            teamA: Number(liveState.score?.teamA || 0),
            teamB: Number(liveState.score?.teamB || 0),
        },
        playerStats: liveState.playerStats && typeof liveState.playerStats === 'object' ? liveState.playerStats : {},
        history: Array.isArray(liveState.history) ? liveState.history : [],
        eventTimeline: Array.isArray(liveState.eventTimeline) ? liveState.eventTimeline : [],
        startedAt: liveState.startedAt || null,
        participantsCount: Object.keys(playersById).length,
    };
};

const denormalizeLiveMatchFromFirestore = (payload = {}) => {
    if (!payload || typeof payload !== 'object') return null;
    if (!Array.isArray(payload.teams) || !payload.playersById || typeof payload.playersById !== 'object') {
        return payload;
    }

    const numberOfTeams = Math.max(2, Number(payload.numberOfTeams) || 2);
    const benchIndex = Number.isInteger(payload.benchIndex) ? payload.benchIndex : getBenchIndex(numberOfTeams);
    const teamEntries = [...payload.teams].sort((left, right) => (Number(left?.index) || 0) - (Number(right?.index) || 0));
    const highestIndex = teamEntries.reduce((currentMax, teamEntry) => (
        Math.max(currentMax, Number(teamEntry?.index) || 0)
    ), benchIndex);
    const playersById = buildPlayersById([], payload.playersById);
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

const validateFirestoreMatchPayload = (payload = {}) => {
    const teams = Array.isArray(payload.teams) ? payload.teams : [];
    const benchQueue = Array.isArray(payload.benchQueue) ? payload.benchQueue : [];
    const activeTeamIds = Array.isArray(payload.activeTeamIds) ? payload.activeTeamIds : [];
    const teamIds = new Set();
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

module.exports = {
    denormalizeLiveMatchFromFirestore,
    getBenchIndex,
    getPlayerId,
    normalizeActiveTeamIds,
    normalizeLiveMatchForFirestore,
    sanitizePlayer,
    validateFirestoreMatchPayload,
};
