import {getEditableMatchPlayers} from './editMatchStatsModel';
export const RANKING_METRICS = [
    { key: 'goals', label: 'Gols', award: 'Artilheiro', unit: 'gols' },
    { key: 'assists', label: 'Assistências', award: 'Garçom', unit: 'assistências' },
    { key: 'tackles', label: 'Desarmes', award: 'Xerifão', unit: 'desarmes' },
    { key: 'saves', label: 'Defesas', award: 'Paredão', unit: 'defesas' },
    { key: 'dribbles', label: 'Dribles', unit: 'dribles' },
    { key: 'failures', label: 'Falhas', award: 'Bola Murcha', unit: 'falhas' },
    { key: 'ownGoals', label: 'Gols contra', unit: 'gols contra' },
    { key: 'yellowCards', label: 'Amarelos', unit: 'amarelos' },
    { key: 'redCards', label: 'Vermelhos', unit: 'vermelhos' },
];

export const getMatchDate = match => {
    for (const value of [match?.date, match?.endedAt]) {
        if (value == null) continue;
        let date;
        try {
            if (typeof value.toDate === 'function') date = value.toDate();
            else if (typeof value.seconds === 'number') date = new Date(value.seconds * 1000 + (value.nanoseconds || 0) / 1e6);
            else if (value instanceof Date) date = value;
            else if (typeof value === 'string' || typeof value === 'number') date = new Date(value);
        } catch { continue; }
        if (date instanceof Date && Number.isFinite(date.getTime())) return date;
    }
    return null;
};

export const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const filterMatchesByPeriod = (matches = [], period, now = new Date()) => {
    const year = now.getFullYear();
    const month = now.getMonth();
    let start = new Date(year, month, now.getDate());
    if (period === 'week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    else if (period === 'month') start = new Date(year, month, 1);
    else if (period === 'quarter') start = new Date(year, Math.floor(month / 3) * 3, 1);
    else if (period === 'semester') start = new Date(year, Math.floor(month / 6) * 6, 1);
    else if (period === 'year') start = new Date(year, 0, 1);
    else if (period === 'all') return matches.filter(match => !!getMatchDate(match));
    return matches.filter(match => {
        const date = getMatchDate(match);
        return date && date >= start && date <= now;
    });
};

const safeCount = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;

// The saved result includes substitutions and swaps. For older matches without
// that map, infer results only from a known side and a valid recorded score.
const matchOutcomes = (match, verified) => {
    const saved = match.resultsPerPlayer;
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        return Object.entries(saved).filter(([id, result]) => verified.has(id) && ['win','loss','draw'].includes(result));
    }
    const rawA = match.score?.teamA, rawB = match.score?.teamB;
    const a = Number(rawA), b = Number(rawB);
    if (rawA == null || rawB == null || !Number.isFinite(a) || !Number.isFinite(b)) return [];
    const sides = ['teamA','teamB'].map(key => new Set((match.teams?.[key] || []).filter(p => p?.id != null).map(p => String(p.id))));
    return sides.flatMap((ids, index) => [...ids].filter(id => verified.has(id) && !sides[1-index].has(id)).map(id => [id,
        a === b ? 'draw' : (index === 0 ? a > b : b > a) ? 'win' : 'loss']));
};

export const aggregateRankings = (players = [], matches = []) => {
    const profiles = new Map(players.filter(p => p?.id != null).map(p => [String(p.id), p]));
    const totals = new Map();
    const days = new Map();
    const ensure = (container, id, stats, participants) => {
        if (!container.has(id)) {
            const profile = profiles.get(id) || participants.get(id) || {};
            container.set(id, {
                id, name: profile.name || stats?.playerName || stats?.name || 'Jogador',
                photoURL: profile.photoURL || profile.avatarURL || stats?.photoURL || null,
                position: profile.position || profile.detailedPosition || stats?.position || '',
                wins: 0, losses: 0,
                ...Object.fromEntries(RANKING_METRICS.map(metric => [metric.key, 0])),
            });
        }
        return container.get(id);
    };
    for (const match of matches) {
        const date = getMatchDate(match);
        if (!date) continue;
        const key = dayKey(date);
        if (!days.has(key)) days.set(key, new Map());
        const participants = new Map([...(match.teams?.teamA || []), ...(match.teams?.teamB || [])].filter(p => p?.id != null).map(p => [String(p.id), p]));
        const fullRoster = Boolean(match.teams?.teamA?.length && match.teams?.teamB?.length);
        const verified = new Set(getEditableMatchPlayers(match, players).map(player => player.id));
        for (const [id, outcome] of matchOutcomes(match, verified)) {
            if (outcome === 'draw') continue;
            const field = outcome === 'win' ? 'wins' : 'losses';
            const stats = match.playerStats?.[id];
            ensure(totals, id, stats, participants)[field]++;
            ensure(days.get(key), id, stats, participants)[field]++;
        }
        for (const [id, stats] of Object.entries(match.playerStats || {})) {
            if (fullRoster && !verified.has(id)) continue;
            if (!fullRoster && !verified.has(id) && !profiles.has(id)) continue;
            const values = RANKING_METRICS.map(metric => [metric.key, safeCount(stats?.[metric.key])]);
            if (!values.some(([, value]) => value > 0)) continue;
            const total = ensure(totals, id, stats, participants);
            const daily = ensure(days.get(key), id, stats, participants);
            for (const [metric, value] of values) {
                total[metric] += value;
                daily[metric] += value;
            }
        }
    }
    return { totals: [...totals.values()], days: [...days.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, records]) => ({date, players: [...records.values()]})) };
};

// The awards belong to a completed session, not to the calendar day or
// leaderboard period. Canonical match records take precedence after edits.
export const aggregatePeladaAwards = (players=[],matches=[],sessions=[]) => {
    const byId = new Map(matches.filter(m=>m?.id!=null).map(m=>[String(m.id),m]));
    return sessions.flatMap(session=>{
        if (!session?.id) return [];
        const embedded=Array.isArray(session.matches)?session.matches:[];
        const ids=Array.isArray(session.matchIds)?[...new Set(session.matchIds.filter(Boolean).map(String))]:[];
        const records=ids.length?ids.map(id=>byId.get(id)).filter(Boolean):embedded.map(m=>byId.get(String(m?.id))||m).filter(Boolean);
        const date=getMatchDate({date:session.playedAt,endedAt:session.date})||getMatchDate(records[0]);
        if(!records.length||!date)return [];
        const datedRecords=records.map(m=>getMatchDate(m)?m:{...m,date});
        return [{id:String(session.id),date:dayKey(date),timestamp:date.getTime(),title:session.title||session.location||'',players:aggregateRankings(players,datedRecords).totals,matchCount:records.length}];
    }).sort((a,b)=>b.timestamp-a.timestamp||b.id.localeCompare(a.id));
};

export const rankByMetric = (players = [], key) => {
    if (!RANKING_METRICS.some(metric => metric.key === key)) return [];
    const tieBreaker = key === 'failures' ? 'losses' : 'wins';
    return players.filter(player => player[key] > 0)
        .sort((a, b) => b[key] - a[key] || safeCount(b[tieBreaker]) - safeCount(a[tieBreaker]) || a.name.localeCompare(b.name, 'pt-BR') || String(a.id).localeCompare(String(b.id)))
        .map((player, index) => ({...player, rank: index + 1, value: player[key]}));
};
