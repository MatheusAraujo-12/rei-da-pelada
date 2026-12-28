const INVALID_PLAYER_FLAGS = ['placeholder', 'isPlaceholder', 'removed', 'isRemoved', 'deleted', 'isDeleted'];
const DEFAULT_ACTIVE_TEAM_IDS = [0, 1];

export const getBenchIndex = (numberOfTeams = 2) => Math.max(2, Number(numberOfTeams) || 2);
export const getDefaultActiveTeamIds = (numberOfTeams = 2) => (
    DEFAULT_ACTIVE_TEAM_IDS.filter((index) => index < Math.max(2, Number(numberOfTeams) || 2))
);
export const normalizeActiveTeamIds = (activeTeamIds, numberOfTeams = 2) => {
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
    return getDefaultActiveTeamIds(totalTeams);
};

export const getPlayerId = (player) => {
    const value = player?.id ?? player?.playerId ?? null;
    return value == null ? null : String(value);
};

export const isValidParticipant = (player) => {
    const playerId = getPlayerId(player);
    if (!player || !playerId) return false;
    return !INVALID_PLAYER_FLAGS.some((flag) => Boolean(player?.[flag]));
};

export const normalizeParticipant = (player) => {
    if (!isValidParticipant(player)) return null;
    return {
        ...player,
        id: getPlayerId(player),
    };
};

export const buildTeamSlotMeta = (index, numberOfTeams = 2) => {
    const benchIndex = getBenchIndex(numberOfTeams);

    if (index === 0) {
        return { teamId: 'team-a', index, kind: 'playing', label: 'Time A' };
    }

    if (index === 1) {
        return { teamId: 'team-b', index, kind: 'playing', label: 'Time B' };
    }

    if (index === benchIndex) {
        return { teamId: 'bench', index, kind: 'bench', label: 'Reservas' };
    }

    if (index < benchIndex) {
        const letter = String.fromCharCode(65 + index);
        return { teamId: `fixed-${index}`, index, kind: 'fixed', label: `Time ${letter}` };
    }

    return { teamId: `queue-${index - benchIndex}`, index, kind: 'queue', label: `Fila ${index - benchIndex}` };
};

export const buildTeamSlots = ({ teams = [], numberOfTeams = 2 }) => {
    const safeTeams = Array.isArray(teams) ? teams : [];
    return safeTeams.map((teamPlayers, index) => ({
        ...buildTeamSlotMeta(index, numberOfTeams),
        players: Array.isArray(teamPlayers) ? teamPlayers : [],
    }));
};

export const buildTeamsFromSlots = ({ teamSlots = [], numberOfTeams = 2 }) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    const highestIndex = teamSlots.reduce((currentMax, teamSlot) => (
        Math.max(currentMax, Number(teamSlot?.index) || 0)
    ), benchIndex);

    const byIndex = new Map();
    teamSlots.forEach((teamSlot) => {
        const index = Number(teamSlot?.index);
        if (!Number.isInteger(index) || index < 0) return;
        byIndex.set(index, Array.isArray(teamSlot?.players) ? teamSlot.players : []);
    });

    return Array.from({ length: highestIndex + 1 }, (_, index) => byIndex.get(index) || []);
};

export const createLiveMatchId = (groupId = 'group') => (
    `live-${String(groupId)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
);

export const buildLiveMatchSnapshot = ({
    groupId,
    matchId,
    numberOfTeams,
    allTeams,
    activeTeamIds,
    timeLeft,
    isPaused,
    score,
    playerStats,
    history,
    eventTimeline,
    startedAt,
    timeLeftUpdatedAt,
}) => {
    const teamSlots = buildTeamSlots({ teams: allTeams, numberOfTeams });
    const uniquePlayers = new Set();

    teamSlots.forEach((teamSlot) => {
        (teamSlot.players || []).forEach((player) => {
            const playerId = getPlayerId(player);
            if (playerId) uniquePlayers.add(playerId);
        });
    });

    return {
        matchId,
        groupId,
        status: 'live',
        numberOfTeams: Math.max(2, Number(numberOfTeams) || 2),
        activeTeamIds: normalizeActiveTeamIds(activeTeamIds, numberOfTeams),
        benchIndex: getBenchIndex(numberOfTeams),
        expectedSlots: teamSlots.length,
        teamSlots,
        allTeams,
        timeLeft,
        isPaused,
        score,
        playerStats,
        history,
        eventTimeline,
        startedAt,
        timeLeftUpdatedAt: timeLeftUpdatedAt || Date.now(),
        participantsCount: uniquePlayers.size,
    };
};
