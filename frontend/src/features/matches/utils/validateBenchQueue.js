import { getActivePlayers, getBenchQueue, getOutsideTeamEntries } from './matchStateSelectors';
import { getPlayerId } from './liveMatchState';

export const validateBenchQueue = (matchState, options = {}) => {
    const activeIds = new Set(getActivePlayers(matchState, options).map((player) => getPlayerId(player)));
    const benchQueue = getBenchQueue(matchState, options);
    const outsideTeamEntries = getOutsideTeamEntries(matchState, options);
    const duplicatesWithActive = benchQueue.filter((player) => activeIds.has(getPlayerId(player)));

    return {
        isValid: duplicatesWithActive.length === 0 && (outsideTeamEntries.length === 0 || benchQueue.length > 0),
        benchQueue,
        duplicatesWithActive,
        outsideTeamCount: outsideTeamEntries.length,
    };
};

export default validateBenchQueue;
