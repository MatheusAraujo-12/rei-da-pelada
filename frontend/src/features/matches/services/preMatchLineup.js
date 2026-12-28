import rebuildTeamsIfNeeded from '../utils/rebuildTeamsIfNeeded';
import { getBenchIndex, getPlayerId, normalizeActiveTeamIds } from '../utils/liveMatchState';

const cloneTeams = (teams = []) => (
    (Array.isArray(teams) ? teams : []).map((team) => (Array.isArray(team) ? [...team] : []))
);

const ensureBenchSlot = (teams, numberOfTeams) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    const nextTeams = cloneTeams(teams);
    while (nextTeams.length <= benchIndex) nextTeams.push([]);
    return { nextTeams, benchIndex };
};

const findPlayer = (teams = [], playerId) => {
    const normalizedPlayerId = String(playerId);
    for (let teamIndex = 0; teamIndex < teams.length; teamIndex += 1) {
        const team = Array.isArray(teams[teamIndex]) ? teams[teamIndex] : [];
        const playerIndex = team.findIndex((player) => getPlayerId(player) === normalizedPlayerId);
        if (playerIndex >= 0) {
            return { teamIndex, playerIndex, player: team[playerIndex] };
        }
    }
    return null;
};

const removePlayerFromTeams = (teams = [], playerId) => (
    cloneTeams(teams).map((team) => team.filter((player) => getPlayerId(player) !== String(playerId)))
);

const normalizeLineupState = ({ allTeams = [], numberOfTeams = 2, activeTeamIds }) => {
    const rebuiltState = rebuildTeamsIfNeeded({
        teams: allTeams,
        numberOfTeams,
    });

    return {
        allTeams: rebuiltState.allTeams,
        activeTeamIds: normalizeActiveTeamIds(activeTeamIds, numberOfTeams),
        numberOfTeams,
    };
};

const resolveTargetTeamIndex = ({ targetTeamId, numberOfTeams, activeTeamIds }) => {
    const numericTeamId = Number(targetTeamId);
    if (Number.isInteger(numericTeamId) && numericTeamId >= 0 && numericTeamId < numberOfTeams) {
        return numericTeamId;
    }

    const normalized = String(targetTeamId || '').trim().toUpperCase();
    if (normalized === 'A') return activeTeamIds[0] ?? 0;
    if (normalized === 'B') return activeTeamIds[1] ?? 1;

    // Any other single letter maps to its fixed-team slot (Time C -> index 2, etc.),
    // matching the convention in liveMatchState.buildTeamSlotMeta.
    if (/^[A-Z]$/.test(normalized)) {
        const letterIndex = normalized.charCodeAt(0) - 65;
        if (letterIndex >= 0 && letterIndex < numberOfTeams) return letterIndex;
    }

    return activeTeamIds[0] ?? 0;
};

export const movePlayerToBench = ({ matchState, playerId }) => {
    const normalizedState = normalizeLineupState(matchState);
    const playerLocation = findPlayer(normalizedState.allTeams, playerId);
    if (!playerLocation) return normalizedState;

    const { nextTeams, benchIndex } = ensureBenchSlot(normalizedState.allTeams, normalizedState.numberOfTeams);
    nextTeams[playerLocation.teamIndex] = nextTeams[playerLocation.teamIndex].filter((player) => getPlayerId(player) !== String(playerId));
    if (!(nextTeams[benchIndex] || []).some((player) => getPlayerId(player) === String(playerId))) {
        nextTeams[benchIndex] = [...(nextTeams[benchIndex] || []), playerLocation.player];
    }

    return {
        ...normalizedState,
        allTeams: rebuildTeamsIfNeeded({
            teams: nextTeams,
            numberOfTeams: normalizedState.numberOfTeams,
        }).allTeams,
    };
};

export const movePlayerIntoActiveTeam = ({ matchState, playerId, targetTeamId }) => {
    const normalizedState = normalizeLineupState(matchState);
    const playerLocation = findPlayer(normalizedState.allTeams, playerId);
    if (!playerLocation) return normalizedState;

    const targetTeamIndex = resolveTargetTeamIndex({
        targetTeamId,
        numberOfTeams: normalizedState.numberOfTeams,
        activeTeamIds: normalizedState.activeTeamIds,
    });
    const nextTeams = removePlayerFromTeams(normalizedState.allTeams, playerId);
    nextTeams[targetTeamIndex] = [...(nextTeams[targetTeamIndex] || []), playerLocation.player];

    return {
        ...normalizedState,
        allTeams: rebuildTeamsIfNeeded({
            teams: nextTeams,
            numberOfTeams: normalizedState.numberOfTeams,
        }).allTeams,
    };
};

export const movePlayerToTeam = ({ matchState, playerId, targetTeamId }) => {
    const normalizedState = normalizeLineupState(matchState);
    const playerLocation = findPlayer(normalizedState.allTeams, playerId);
    if (!playerLocation) return normalizedState;

    const targetTeamIndex = resolveTargetTeamIndex({
        targetTeamId,
        numberOfTeams: normalizedState.numberOfTeams,
        activeTeamIds: normalizedState.activeTeamIds,
    });
    const nextTeams = removePlayerFromTeams(normalizedState.allTeams, playerId);
    nextTeams[targetTeamIndex] = [...(nextTeams[targetTeamIndex] || []), playerLocation.player];

    return {
        ...normalizedState,
        allTeams: rebuildTeamsIfNeeded({
            teams: nextTeams,
            numberOfTeams: normalizedState.numberOfTeams,
        }).allTeams,
    };
};

export const updatePreMatchLineup = ({ matchState, mode, playerId, targetTeamId }) => {
    if (mode === 'move_to_bench') {
        return movePlayerToBench({ matchState, playerId });
    }

    if (mode === 'move_into_active') {
        return movePlayerIntoActiveTeam({ matchState, playerId, targetTeamId });
    }

    if (mode === 'move_to_team') {
        return movePlayerToTeam({ matchState, playerId, targetTeamId });
    }

    return normalizeLineupState(matchState);
};

const preMatchLineup = {
    movePlayerIntoActiveTeam,
    movePlayerToBench,
    movePlayerToTeam,
    updatePreMatchLineup,
};

export default preMatchLineup;
