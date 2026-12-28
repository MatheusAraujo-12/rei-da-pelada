import { createEmptyPlayerStats } from '../matches/utils/matchTransformers';

export const EDITABLE_STATS = [
    ['goals', 'Gols'], ['ownGoals', 'Gols contra'], ['assists', 'Assistências'], ['dribbles', 'Dribles'],
    ['tackles', 'Desarmes'], ['saves', 'Defesas'], ['failures', 'Falhas'], ['yellowCards', 'Cartões amarelos'], ['redCards', 'Cartões vermelhos'],
];
export const count = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;

export const getEditableMatchPlayers = (match = {}, profiles = []) => {
    const records = new Map();
    const profileMap = new Map(profiles.filter(p => p?.id != null).map(p => [String(p.id), p]));
    const add = (id, name, team) => {
        if (id == null) return;
        const key = String(id);
        const profile = profileMap.get(key);
        const record = records.get(key) || {id: key, name: profile?.name || name || 'Jogador sem nome', photoURL: profile?.photoURL || profile?.avatarURL || null, teams: []};
        if (record.name === 'Jogador sem nome' && name) record.name = name;
        if (["teamA", "teamB"].includes(team) && !record.teams.includes(team)) record.teams.push(team);
        records.set(key, record);
    };
    for (const [team, roster] of Object.entries(match.teams || {})) {
        if (!['teamA', 'teamB'].includes(team) || !Array.isArray(roster)) continue;
        roster.forEach(player => add(player?.id, player?.name, team));
    }
    for (const event of match.events || []) {
        if (event.type === 'latePlayer') continue;
        add(event.playerId, event.playerName, event.teamKey);
        add(event.playerOutId, event.playerOutName, event.teamKey);
        add(event.playerInId, event.playerInName, event.teamKey);
        if (event.type === 'teamSwap') {
            add(event.playerAId, event.playerAName, event.teamAKey);
            add(event.playerBId, event.playerBName, event.teamBKey);
            add(event.playerAId, event.playerAName, event.teamBKey);
            add(event.playerBId, event.playerBName, event.teamAKey);
        }
    }
    if (records.size === 0) for (const [id, stats] of Object.entries(match.playerStats || {})) {
        if (EDITABLE_STATS.some(([key]) => count(stats?.[key]) > 0)) add(id, stats?.name || stats?.playerName);
    }
    return [...records.values()].sort((a,b) => a.name.localeCompare(b.name));
};

export const initialMatchStats = match => Object.fromEntries(getEditableMatchPlayers(match || {}).map(({id}) => [id, {...match?.playerStats?.[id], ...Object.fromEntries(EDITABLE_STATS.map(([key]) => [key, count(match?.playerStats?.[id]?.[key])]))}]));

export const changeMatchStat = (stats, playerId, key, delta) => {
    if (!EDITABLE_STATS.some(([stat]) => stat === key)) return stats;
    const playerStats = {...createEmptyPlayerStats(), ...stats[playerId]};
    playerStats[key] = count(count(playerStats[key]) + delta);
    return {...stats, [playerId]: playerStats};
};

// A score may be derived only if all scorers have a single known team.
// Matches with team swaps or incomplete historical attribution remain manual.
export const possibleScoreFromStats = (players, stats) => {
    const score = {teamA: 0, teamB: 0};
    const ids = new Map(players.map(p => [p.id, p]));
    for (const [id, stat] of Object.entries(stats)) {
        const goals = count(stat?.goals), ownGoals = count(stat?.ownGoals);
        if (!goals && !ownGoals) continue;
        const team = ids.get(id)?.teams;
        if (team?.length !== 1) return null;
        score[team[0]] += goals;
        score[team[0] === 'teamA' ? 'teamB' : 'teamA'] += ownGoals;
    }
    return score;
};
