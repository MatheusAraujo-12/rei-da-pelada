import calculateOverall from '../../../utils/players/calculateOverall';
import { getBenchIndex, getDefaultActiveTeamIds, getPlayerId, normalizeParticipant } from './liveMatchState';

const sanitizePlayers = (players = []) => {
    const seen = new Set();
    return (Array.isArray(players) ? players : []).reduce((accumulator, player) => {
        const normalizedPlayer = normalizeParticipant(player);
        const playerId = getPlayerId(normalizedPlayer);
        if (!normalizedPlayer || !playerId || seen.has(playerId)) return accumulator;
        seen.add(playerId);
        return [...accumulator, normalizedPlayer];
    }, []);
};

export const autoBuildTeams = ({ players = [], numberOfTeams = 2, playersPerTeam = 0, drawType = 'self' }) => {
    const list = sanitizePlayers(players);
    const totalTeams = Math.max(2, Number(numberOfTeams) || 2);

    const playersWithOverall = list.map((player) => {
        let overall;
        if (drawType === 'admin' && player.adminOverall) overall = calculateOverall(player.adminOverall);
        else if (drawType === 'peer' && player.peerOverall) overall = calculateOverall(player.peerOverall?.avgSkills);
        else overall = calculateOverall(player.selfOverall);
        return { ...player, overall };
    });

    const positionOrder = {
        Goleiro: 1,
        Defensor: 2,
        Volante: 3,
        'Meio-Campo': 4,
        Ponta: 5,
        Atacante: 6,
    };

    // Reserve overflow by the selected roster order, rather than by a position/rating sort.
    const capacity = playersPerTeam > 0 ? Math.floor(playersPerTeam) : Math.ceil(list.length / totalTeams);
    const eligible = playersWithOverall.slice(0, capacity * totalTeams);
    const positionOf = player => player.position === 'Goleiro' ? 'Goleiro' : player.detailedPosition || 'Linha';
    eligible.sort((left, right) => (
        (positionOrder[positionOf(left)] || 99) - (positionOrder[positionOf(right)] || 99)
        || (Number(right.overall) || 0) - (Number(left.overall) || 0)
    ));

    const teams = Array.from({ length: totalTeams }, () => []);
    const teamTotals = Array(totalTeams).fill(0);
    for (const player of eligible) {
        const position = positionOf(player);
        const positionCount = team => team.filter(teammate => positionOf(teammate) === position).length;
        const candidates = teams.map((team, index) => ({ team, index }))
            .filter(({team}) => team.length < capacity)
            .sort((a, b) => positionCount(a.team) - positionCount(b.team)
                || a.team.length - b.team.length
                || teamTotals[a.index] - teamTotals[b.index]
                || a.index - b.index);
        if (!candidates.length) break;
        const target = candidates[0];
        target.team.push(player);
        teamTotals[target.index] += Number(player.overall) || 0;
    }
    return teams;
};

export const buildTeamsForMatch = ({
    players = [],
    existingTeams,
    numberOfTeams = 2,
    playersPerTeam = 0,
    drawType = 'self',
    setupMode = 'auto',
}) => {
    const totalTeams = Math.max(2, Number(numberOfTeams) || 2);
    const selectedPlayers = sanitizePlayers(players);
    const benchPlayers = [];
    const seen = new Set();
    let offset = 0;
    const arrivalTeams = () => Array.from({length: totalTeams}, (_, index) => {
        const size = playersPerTeam > 0 ? Math.floor(playersPerTeam)
            : Math.floor(selectedPlayers.length / totalTeams) + (index < selectedPlayers.length % totalTeams ? 1 : 0);
        const team = selectedPlayers.slice(offset, offset + size);
        offset += size;
        return team;
    });
    const autoBuiltTeams = Array.isArray(existingTeams) ? null : setupMode === 'arrival' ? arrivalTeams() : autoBuildTeams({
        players: selectedPlayers,
        numberOfTeams: totalTeams,
        playersPerTeam,
        drawType,
    });

    const fixedTeams = Array.from({ length: totalTeams }, (_, index) => {
        const baseTeam = Array.isArray(existingTeams)
            ? (Array.isArray(existingTeams[index]) ? existingTeams[index] : [])
            : null;
        const sourcePlayers = baseTeam || autoBuiltTeams?.[index] || [];

        return sourcePlayers.reduce((accumulator, player) => {
            const normalizedPlayer = normalizeParticipant(player);
            const playerId = getPlayerId(normalizedPlayer);

            if (!normalizedPlayer || !playerId || seen.has(playerId)) return accumulator;

            if (playersPerTeam > 0 && accumulator.length >= playersPerTeam) {
                seen.add(playerId);
                benchPlayers.push(normalizedPlayer);
                return accumulator;
            }

            seen.add(playerId);
            return [...accumulator, normalizedPlayer];
        }, []);
    });

    selectedPlayers.forEach((player) => {
        const playerId = getPlayerId(player);
        if (!playerId || seen.has(playerId)) return;
        seen.add(playerId);
        benchPlayers.push(player);
    });

    const benchIndex = getBenchIndex(totalTeams);
    const allTeams = Array.from({ length: benchIndex + 1 }, (_, index) => {
        if (index < totalTeams) return fixedTeams[index] || [];
        if (index === benchIndex) return benchPlayers;
        return [];
    });

    return {
        numberOfTeams: totalTeams,
        activeTeamIds: getDefaultActiveTeamIds(totalTeams),
        benchIndex,
        teams: fixedTeams,
        benchPlayers,
        allTeams,
    };
};

export default autoBuildTeams;
