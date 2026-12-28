import { buildTeamSlotMeta, buildTeamsFromSlots, getBenchIndex, isValidParticipant, normalizeParticipant } from './liveMatchState';
import validateParticipants from './validateParticipants';

const normalizeTeamsInput = ({ teams, teamSlots, fallbackTeams, numberOfTeams }) => {
    if (Array.isArray(teamSlots) && teamSlots.length > 0) {
        return buildTeamsFromSlots({ teamSlots, numberOfTeams });
    }

    if (Array.isArray(teams) && teams.length > 0) {
        return teams;
    }

    if (Array.isArray(fallbackTeams) && fallbackTeams.length > 0) {
        return fallbackTeams;
    }

    return [];
};

export const rebuildTeamsIfNeeded = ({
    teams,
    teamSlots,
    fallbackTeams,
    numberOfTeams = 2,
    expectedSlots,
}) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    const sourceTeams = normalizeTeamsInput({ teams, teamSlots, fallbackTeams, numberOfTeams });
    const targetLength = Math.max(
        benchIndex + 1,
        Number(expectedSlots) || 0,
        Array.isArray(sourceTeams) ? sourceTeams.length : 0,
    );

    const seen = new Set();
    const rebuiltTeams = Array.from({ length: targetLength }, (_, index) => {
        const currentTeam = Array.isArray(sourceTeams?.[index]) ? sourceTeams[index] : [];
        return currentTeam.reduce((accumulator, player) => {
            if (!isValidParticipant(player)) return accumulator;

            const normalizedPlayer = normalizeParticipant(player);
            if (!normalizedPlayer?.id || seen.has(normalizedPlayer.id)) return accumulator;

            seen.add(normalizedPlayer.id);
            return [...accumulator, normalizedPlayer];
        }, []);
    });

    const normalizedTeamSlots = rebuiltTeams.map((players, index) => ({
        ...buildTeamSlotMeta(index, numberOfTeams),
        players,
    }));

    const validation = validateParticipants(rebuiltTeams);
    const changed = (
        !Array.isArray(teams)
        || teams.length !== rebuiltTeams.length
        || validation.duplicates.length > 0
        || validation.invalidPlayers.length > 0
    );

    return {
        isValid: validation.isValid && rebuiltTeams.length >= benchIndex + 1,
        changed,
        benchIndex,
        allTeams: rebuiltTeams,
        teamSlots: normalizedTeamSlots,
        validation,
    };
};

export default rebuildTeamsIfNeeded;
