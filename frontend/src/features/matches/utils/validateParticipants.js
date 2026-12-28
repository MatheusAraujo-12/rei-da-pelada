import { getPlayerId, isValidParticipant, normalizeParticipant } from './liveMatchState';

const toTeamsArray = (teams) => {
    if (Array.isArray(teams)) return teams;
    if (Array.isArray(teams?.teamSlots)) {
        return teams.teamSlots
            .sort((left, right) => (Number(left?.index) || 0) - (Number(right?.index) || 0))
            .map((teamSlot) => teamSlot?.players || []);
    }
    if (teams && typeof teams === 'object') return Object.values(teams);
    return [];
};

export const validateParticipants = (teams) => {
    const seen = new Map();
    const invalidPlayers = [];
    const duplicates = [];
    const normalizedTeams = [];

    toTeamsArray(teams).forEach((team, teamIndex) => {
        const sanitizedTeam = [];

        (Array.isArray(team) ? team : []).forEach((player, playerIndex) => {
            if (!isValidParticipant(player)) {
                invalidPlayers.push({ teamIndex, playerIndex, player });
                return;
            }

            const normalizedPlayer = normalizeParticipant(player);
            const playerId = getPlayerId(normalizedPlayer);
            const previousLocation = seen.get(playerId);

            if (previousLocation) {
                duplicates.push({
                    playerId,
                    firstLocation: previousLocation,
                    duplicateLocation: { teamIndex, playerIndex },
                });
                return;
            }

            seen.set(playerId, { teamIndex, playerIndex });
            sanitizedTeam.push(normalizedPlayer);
        });

        normalizedTeams.push(sanitizedTeam);
    });

    return {
        isValid: invalidPlayers.length === 0 && duplicates.length === 0,
        count: seen.size,
        duplicates,
        invalidPlayers,
        normalizedTeams,
        playerIds: Array.from(seen.keys()),
    };
};

export default validateParticipants;
