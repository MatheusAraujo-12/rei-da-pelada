import {aggregateRankings, dayKey, filterMatchesByPeriod, getMatchDate, rankByMetric} from './hallOfFameStats';

const p = (id,name) => ({id,name});
const makeMatch = (date, stats, teams = {}) => ({date, teams, playerStats: stats});

test('aceita timestamp Firestore e usa data local, ignorando datas inválidas', () => {
    const date = new Date(2026, 11, 26, 23, 30);
    expect(dayKey(getMatchDate({date:{seconds:date.getTime()/1000}}))).toBe('2026-12-26');
    expect(getMatchDate({date:'invalid', endedAt:date.toISOString()})).toEqual(date);
    expect(getMatchDate({date:'invalid'})).toBeNull();
});

test('filtra a semana a partir da segunda-feira e rejeita partidas futuras', () => {
    const now = new Date(2026, 11, 26, 13);
    const dates = [new Date(2026, 11, 20), new Date(2026, 11, 21), new Date(2026, 11, 26, 12), new Date(2026, 11, 27)];
    expect(filterMatchesByPeriod(dates.map(d=>makeMatch(d,{})), 'week', now).map(m=>m.date.getDate())).toEqual([21,26]);
});

test('agrega estatísticas por dia, conserva jogador histórico e não pontua valores negativos', () => {
    const days = [new Date(2026, 11, 24, 23, 30),new Date(2026, 11, 25, 10)];
    const result = aggregateRankings([p('a','Ana')], [makeMatch(days[0],{a:{goals:2, assists:-1},b:{goals:2}}, {teamB:[p('b','Bruno')]}), makeMatch(days[1],{a:{goals:1,redCards:1}})]);
    expect(result.days.map(day=>day.date)).toEqual(['2026-12-25','2026-12-24']);
    expect(rankByMetric(result.totals,'goals').map(x=>[x.name,x.value])).toEqual([['Ana',3],['Bruno',2]]);
    expect(rankByMetric(result.totals,'assists')).toEqual([]);
    expect(rankByMetric(result.totals,'redCards')[0].value).toBe(1);
});

test('empates compartilham classificação e todos os vencedores do dia são mantidos', () => {
    const list = [{id:'b',name:'B',goals:3},{id:'a',name:'A',goals:3},{id:'c',name:'C',goals:1}];
    expect(rankByMetric(list,'goals').map(p=>p.rank)).toEqual([1,1,3]);
});

test('ranking nao exibe IDs fantasma quando a escalacao confirma os participantes', () => {
  const result=aggregateRankings([], [makeMatch(new Date(2026,11,27),{a:{goals:1},ghost:{goals:10}}, {teamA:[p('a','Ana')],teamB:[p('b','Bruno')]})]);
  expect(rankByMetric(result.totals,'goals').map(x=>x.id)).toEqual(['a']);
});
