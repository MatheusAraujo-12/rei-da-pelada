export const deepClone = (value) => {
    try {
        if (typeof structuredClone === 'function') return structuredClone(value);
    } catch {}
    return JSON.parse(JSON.stringify(value));
};

export const createEmptyPlayerStats = () => ({
    goals: 0,
    ownGoals: 0,
    assists: 0,
    dribbles: 0,
    tackles: 0,
    saves: 0,
    failures: 0,
    yellowCards: 0,
    redCards: 0,
});

export const fillPlayerStats = (stats = {}) => ({ ...createEmptyPlayerStats(), ...stats });

export const deriveStatsFromTimeline = (timeline = []) => {
    const derived = {};

    const ensure = (playerId) => {
        if (!playerId) return null;
        if (!derived[playerId]) derived[playerId] = createEmptyPlayerStats();
        return derived[playerId];
    };

    timeline.forEach((event) => {
        const target = ensure(event?.playerId);
        if (!target) return;

        switch (event.type) {
            case 'goal':
                target.goals += 1;
                break;
            case 'ownGoal':
                target.ownGoals += 1;
                break;
            case 'assist':
                target.assists += 1;
                break;
            case 'dribble':
                target.dribbles += 1;
                break;
            case 'tackle':
                target.tackles += 1;
                break;
            case 'save':
                target.saves += 1;
                break;
            case 'yellowCards':
            case 'yellowCard':
                target.yellowCards += 1;
                break;
            case 'redCards':
            case 'redCard':
                target.redCards += 1;
                break;
            case 'failure':
                target.failures += 1;
                break;
            default:
                break;
        }
    });

    return derived;
};

export const buildResultsPerPlayer = ({ teamA = [], teamB = [], score = {} }) => {
    const map = {};
    const teamAScore = Number(score?.teamA || 0);
    const teamBScore = Number(score?.teamB || 0);
    const winnerKey = teamAScore > teamBScore ? 'teamA' : (teamBScore > teamAScore ? 'teamB' : null);

    teamA.forEach((player) => {
        if (!player?.id) return;
        map[player.id] = winnerKey === 'teamA' ? 'win' : (winnerKey === 'teamB' ? 'loss' : 'draw');
    });
    teamB.forEach((player) => {
        if (!player?.id) return;
        map[player.id] = winnerKey === 'teamB' ? 'win' : (winnerKey === 'teamA' ? 'loss' : 'draw');
    });

    return map;
};

export const removeTimelineAction = (timeline, actionId) => actionId ? timeline.filter(event => event.actionId !== actionId) : timeline.slice(0, -1);

// Reconstruct participation from the persisted lineup and timeline, never from
// arbitrary statistic-map keys. Current lineups win over older assignments.
export const buildFinalMatchParticipants = ({teams, allTeams, events = [], playerStats = {}}) => {
    const known = new Map((allTeams || []).flat().filter(p => p?.id).map(p => [String(p.id), p]));
    const assignment = new Map();
    const add = (id, team) => {
        if (id == null || !['teamA','teamB'].includes(team)) return;
        const key = String(id);
        if (known.has(key) && !assignment.has(key)) assignment.set(key, team);
    };
    for (const team of ['teamA','teamB']) {
        for (const player of teams?.[team] || []) {
            if (!player?.id) continue;
            known.set(String(player.id),player);
            add(player.id,team);
        }
    }
    for (const event of [...events].reverse()) {
        if (event.type === 'substitution') {
            add(event.playerOutId,event.teamKey); add(event.playerInId,event.teamKey);
        } else if (event.type === 'teamSwap') {
            add(event.playerAId,event.teamBKey); add(event.playerBId,event.teamAKey);
        } else if (event.type === 'teamReplacement') {
            (event.outIds || []).forEach(id => add(id,event.teamKey));
            (event.inIds || []).forEach(id => add(id,event.teamKey));
        } else if (event.type !== 'latePlayer') {
            add(event.playerId,event.teamKey);
        }
    }
    const finalTeams = {teamA:[],teamB:[]};
    const stats = {};
    const derived = deriveStatsFromTimeline(events);
    for (const [id,team] of assignment) {
        const player = known.get(id);
        finalTeams[team].push(player);
        const recorded = playerStats[id] || derived[id] || {};
        stats[id] = {...Object.fromEntries(Object.keys(createEmptyPlayerStats()).map(key => [
            key, Math.max(0,Math.floor(Number(recorded[key]) || 0)),
        ])), name: player.name || 'Jogador'};
    }
    return {teams:finalTeams,playerStats:stats};
};
