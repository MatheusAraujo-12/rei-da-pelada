import rebuildTeamsIfNeeded from './rebuildTeamsIfNeeded';
import { buildTeamSlotMeta, getBenchIndex, getPlayerId, normalizeActiveTeamIds } from './liveMatchState';

const getNumberOfTeams = (matchState, options = {}) => (
    Math.max(2, Number(matchState?.numberOfTeams ?? options.numberOfTeams) || 2)
);

const getSourceTeams = (matchState) => {
    if (Array.isArray(matchState)) return matchState;
    return matchState?.allTeams || matchState?.teams || [];
};

const getNormalizedTeams = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    return rebuildTeamsIfNeeded({
        teams: getSourceTeams(matchState),
        numberOfTeams,
    }).allTeams;
};

const dedupePlayers = (players = []) => {
    const seen = new Set();
    return (Array.isArray(players) ? players : []).reduce((accumulator, player) => {
        const playerId = getPlayerId(player);
        if (!playerId || seen.has(playerId)) return accumulator;
        seen.add(playerId);
        return [...accumulator, player];
    }, []);
};

export const getActiveTeamIds = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    return normalizeActiveTeamIds(matchState?.activeTeamIds ?? options.activeTeamIds, numberOfTeams);
};

export const getFixedTeams = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    const teams = getNormalizedTeams(matchState, { numberOfTeams });
    return Array.from({ length: numberOfTeams }, (_, index) => teams[index] || []);
};

export const getFixedTeamOptions = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    const fixedTeams = getFixedTeams(matchState, { numberOfTeams });
    return fixedTeams.map((players, index) => ({
        ...buildTeamSlotMeta(index, numberOfTeams),
        players,
    }));
};

export const getActiveTeams = (matchState, options = {}) => {
    const fixedTeamOptions = getFixedTeamOptions(matchState, options);
    const activeTeamIds = getActiveTeamIds(matchState, options);
    return activeTeamIds
        .map((teamIndex) => fixedTeamOptions.find((team) => team.index === teamIndex))
        .filter(Boolean);
};

export const getPlayingTeams = (matchState, options = {}) => {
    const activeTeams = getActiveTeams(matchState, options);
    return {
        teamA: activeTeams[0]?.players || [],
        teamB: activeTeams[1]?.players || [],
    };
};

export const getActivePlayers = (matchState, options = {}) => {
    const activeTeams = getActiveTeams(matchState, options);
    return dedupePlayers(activeTeams.flatMap((team) => team?.players || []));
};

export const getLooseBenchPlayers = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    const teams = getNormalizedTeams(matchState, { numberOfTeams });
    const benchIndex = getBenchIndex(numberOfTeams);
    return dedupePlayers(teams[benchIndex] || []);
};

export const getOutsideTeamEntries = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    const activeTeamIds = new Set(getActiveTeamIds(matchState, { ...options, numberOfTeams }));
    const fixedTeamOptions = getFixedTeamOptions(matchState, { numberOfTeams });
    const teams = getNormalizedTeams(matchState, { numberOfTeams });
    const queueEntries = teams
        .slice(getBenchIndex(numberOfTeams) + 1)
        .map((players, offset) => ({
            ...buildTeamSlotMeta(getBenchIndex(numberOfTeams) + 1 + offset, numberOfTeams),
            players,
        }))
        .filter((team) => Array.isArray(team.players) && team.players.length > 0);

    return [
        ...fixedTeamOptions.filter((team) => !activeTeamIds.has(team.index) && team.players.length > 0),
        ...queueEntries,
    ];
};

// Reorder only visible waiting teams; empty slots and the reserve slot are untouched.
export const reorderWaitingTeams = (matchState, queueIndex, direction) => {
    const sourceTeams = getSourceTeams(matchState);
    const entries = getOutsideTeamEntries(matchState);
    const targetIndex = queueIndex + (direction === 'up' ? -1 : 1);
    if (!entries[queueIndex] || !entries[targetIndex]) return sourceTeams;
    const next = [...sourceTeams];
    const first = entries[queueIndex].index;
    const second = entries[targetIndex].index;
    [next[first], next[second]] = [next[second], next[first]];
    return next;
};
export const getWaitingTeams = (matchState, options = {}) => (
    getOutsideTeamEntries(matchState, options).map((team) => team.players)
);

export const getPlayersOutsideCurrentGame = (matchState, options = {}) => dedupePlayers([
    ...getOutsideTeamEntries(matchState, options).flatMap((team) => team.players || []),
    ...getLooseBenchPlayers(matchState, options),
]);

export const prioritizeReserveQueue = (players,priorityIds=[]) => {
    const order=new Map(priorityIds.map((id,index)=>[String(id),index]));
    return [...players].sort((a,b)=>(order.get(getPlayerId(a))??Infinity)-(order.get(getPlayerId(b))??Infinity));
};
export const updateReservePriority = (previousIds, outsidePlayers, arrivalIds=[]) => {
    const ids=outsidePlayers.map(getPlayerId).filter(Boolean);
    const remaining=previousIds.filter(id=>ids.includes(id));
    const newcomers=prioritizeReserveQueue(outsidePlayers.filter(p=>!remaining.includes(getPlayerId(p))),arrivalIds).map(getPlayerId);
    const next=[...remaining,...newcomers];
    return next.length===previousIds.length&&next.every((id,i)=>id===previousIds[i])?previousIds:next;
};
export const getBenchQueue = (matchState, options = {}) => {
    const players=getPlayersOutsideCurrentGame(matchState, options);
    const priority=options.reservePriorityIds??matchState?.reservePriorityIds;
    return Array.isArray(priority)?prioritizeReserveQueue(players,priority):players;
};
export const getBenchPlayers = (matchState, options = {}) => getBenchQueue(matchState, options);

export const getAvailableSubstitutes = (matchState, options = {}) => {
    const activeIds = new Set(getActivePlayers(matchState, options).map((player) => getPlayerId(player)));
    return getBenchQueue(matchState, options).filter((player) => {
        const playerId = getPlayerId(player);
        return playerId && !activeIds.has(playerId);
    });
};

export const getActiveTeamOptions = (matchState, options = {}) => getActiveTeams(matchState, options).map((team, index) => ({
    ...team,
    activeSlot: index === 0 ? 'teamA' : 'teamB',
    activeLabel: index === 0 ? 'Time A' : 'Time B',
}));

export const getLatePlayerDestinations = (matchState, options = {}) => {
    const numberOfTeams = getNumberOfTeams(matchState, options);
    return [
        ...getFixedTeamOptions(matchState, { numberOfTeams }),
        {
            ...buildTeamSlotMeta(getBenchIndex(numberOfTeams), numberOfTeams),
            players: getLooseBenchPlayers(matchState, { numberOfTeams }),
        },
    ];
};

const matchStateSelectors = {
    getActivePlayers,
    getActiveTeamIds,
    getActiveTeamOptions,
    getActiveTeams,
    getAvailableSubstitutes,
    getBenchPlayers,
    getBenchQueue,
    getFixedTeamOptions,
    getFixedTeams,
    getLatePlayerDestinations,
    getLooseBenchPlayers,
    getOutsideTeamEntries,
    getPlayersOutsideCurrentGame,
    getPlayingTeams,
    getWaitingTeams,
};

export default matchStateSelectors;
