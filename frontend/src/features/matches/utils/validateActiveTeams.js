import { normalizeActiveTeamIds } from './liveMatchState';

export const validateActiveTeams = ({ allTeams = [], numberOfTeams = 2, activeTeamIds }) => {
    const normalizedActiveTeamIds = normalizeActiveTeamIds(activeTeamIds, numberOfTeams);
    const missingTeams = normalizedActiveTeamIds.filter((teamIndex) => !Array.isArray(allTeams?.[teamIndex]));
    const emptyTeams = normalizedActiveTeamIds.filter((teamIndex) => Array.isArray(allTeams?.[teamIndex]) && allTeams[teamIndex].length === 0);

    return {
        isValid: missingTeams.length === 0 && emptyTeams.length === 0 && normalizedActiveTeamIds.length === 2,
        activeTeamIds: normalizedActiveTeamIds,
        missingTeams,
        emptyTeams,
    };
};

export default validateActiveTeams;
