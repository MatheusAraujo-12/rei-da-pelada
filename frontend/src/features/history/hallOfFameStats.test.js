import {aggregateRankings, aggregatePeladaAwards, dayKey, filterMatchesByPeriod, getMatchDate, rankByMetric} from './hallOfFameStats';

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

test('desempata fundamentos por vitórias e Bola Murcha por derrotas, mantendo apenas um primeiro colocado', () => {
    const list = [{id:'a',name:'A',goals:3,assists:3,tackles:3,saves:3,failures:3,wins:1,losses:4},
        {id:'b',name:'B',goals:3,assists:3,tackles:3,saves:3,failures:3,wins:4,losses:1},
        {id:'c',name:'C',goals:1,assists:1,tackles:1,saves:1,failures:1,wins:9,losses:9}];
    for (const key of ['goals','assists','tackles','saves']) {
        expect(rankByMetric(list,key).map(p=>[p.id,p.rank])).toEqual([['b',1],['a',2],['c',3]]);
    }
    expect(rankByMetric(list,'failures').map(p=>[p.id,p.rank])).toEqual([['a',1],['b',2],['c',3]]);
});

test('empate absoluto usa nome e ID para ter um resultado determinístico independentemente da ordem de entrada',()=>{
    const list=[{id:'b',name:'Alex',goals:3,wins:2},{id:'a',name:'Alex',goals:3,wins:2},{id:'c',name:'Bruno',goals:3,wins:2}];
    expect(rankByMetric(list,'goals').map(p=>[p.id,p.rank])).toEqual([['a',1],['b',2],['c',3]]);
    expect(rankByMetric([...list].reverse(),'goals')).toEqual(rankByMetric(list,'goals'));
    expect(rankByMetric([{id:'a',name:'Alex',goals:0,wins:5}],'goals')).toEqual([]);
});

test('contabiliza vitórias e derrotas da pelada mesmo em partidas sem eventos individuais e respeita resultados canônicos',()=>{
    const date=new Date(2026,11,29,15),players=[p('a','Ana'),p('b','Bruno')],teams={teamA:[players[0]],teamB:[players[1]]};
    const first={id:'m1',...makeMatch(date,{a:{goals:2,failures:1},b:{goals:2,failures:1}},teams),score:{teamA:1,teamB:0}};
    const second={id:'m2',...makeMatch(date,{},teams),score:{teamA:0,teamB:1},resultsPerPlayer:{a:'loss',b:'win',ghost:'win'}};
    const third={id:'m3',...makeMatch(date,{},teams),score:{teamA:1,teamB:0},resultsPerPlayer:{a:'loss',b:'win'}};
    const draw={id:'m4',...makeMatch(date,{},teams),score:{teamA:0,teamB:0}};
    const other={id:'m5',...makeMatch(date,{},teams),score:{teamA:3,teamB:0}};
    const [awards]=aggregatePeladaAwards(players,[first,second,third,draw,other],[{id:'s',date,matchIds:['m1','m2','m3','m4']}]);
    expect(awards.players).toEqual(expect.arrayContaining([expect.objectContaining({id:'a',wins:1,losses:2}),expect.objectContaining({id:'b',wins:2,losses:1})]));
    expect(awards.players.some(x=>x.id==='ghost')).toBe(false);
    expect(rankByMetric(awards.players,'goals')[0].id).toBe('b');
    expect(rankByMetric(awards.players,'failures')[0].id).toBe('a');
});

test('ranking nao exibe IDs fantasma quando a escalacao confirma os participantes', () => {
  const result=aggregateRankings([], [makeMatch(new Date(2026,11,27),{a:{goals:1},ghost:{goals:10}}, {teamA:[p('a','Ana')],teamB:[p('b','Bruno')]})]);
  expect(rankByMetric(result.totals,'goals').map(x=>x.id)).toEqual(['a']);
});

test('destaques de peladas diferentes no mesmo dia nunca somam e usam partidas editadas',()=>{
    const players=[p('a','Ana'),p('b','Bruno')];
    const date=new Date(2026,11,29,15);
    const first={id:'m1',...makeMatch(date,{a:{goals:7}})};
    const second={id:'m2',...makeMatch(date,{b:{goals:2}})};
    const third={id:'m3',...makeMatch(new Date(+date+86400000),{b:{goals:1}})};
    const ongoing={id:'open',...makeMatch(date,{a:{goals:99}})};
    const sessions=[{id:'early',date,matchIds:['m1']},{id:'late',date:new Date(+date+3600000),matchIds:['m2','m3'],matches:[{...second,playerStats:{a:{goals:99}}}]}];
    const awards=aggregatePeladaAwards(players,[first,second,third,ongoing],sessions);
    expect(awards.map(x=>x.id)).toEqual(['late','early']);
    expect(rankByMetric(awards[0].players,'goals').map(x=>[x.id,x.value])).toEqual([['b',3]]);
    expect(rankByMetric(awards[1].players,'goals')[0].value).toBe(7);
});
