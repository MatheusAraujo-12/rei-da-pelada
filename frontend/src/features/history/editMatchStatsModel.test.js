import {changeMatchStat, getEditableMatchPlayers, initialMatchStats, possibleScoreFromStats} from './editMatchStatsModel';
import {deriveStatsFromTimeline, removeTimelineAction} from '../matches/utils/matchTransformers';
const match = {teams:{teamA:[{id:'1',name:'Pedro'}],teamB:[{id:'2',name:'João'}]}, playerStats:{1:{goals:1},2:{ownGoals:1}},events:[{type:'substitution',playerOutId:'3',playerOutName:'Carlos',playerInId:'1',teamKey:'teamA'}]};

test('inclui participante histórico da substituição sem cadastro atual',()=>{
    const roster=getEditableMatchPlayers(match,[]);
    expect(roster.find(p=>p.id==='3').name).toBe('Carlos');
    expect(roster.find(p=>p.id==='3').teams).toEqual(['teamA']);
});

test('edita gol contra e cartões sem zerar os demais valores, nem aceitar negativos',()=>{
    let stats=initialMatchStats(match);
    stats=changeMatchStat(stats,'1','redCards',1);
    stats=changeMatchStat(stats,'1','ownGoals',1);
    stats=changeMatchStat(stats,'1','goals',-10);
    expect(stats['1']).toMatchObject({goals:0,ownGoals:1,redCards:1});
    expect(stats['2'].ownGoals).toBe(1);
});

test('placar sugerido considera gols contra e evita atribuir gol de jogador que trocou de time',()=>{
    const roster=getEditableMatchPlayers(match,[]);
    expect(possibleScoreFromStats(roster,initialMatchStats(match))).toEqual({teamA:2,teamB:0});
    const swapped=getEditableMatchPlayers({...match,events:[...match.events,{type:'teamSwap',playerAId:'1',playerBId:'2',teamAKey:'teamA',teamBKey:'teamB'}]});
    expect(possibleScoreFromStats(swapped,initialMatchStats(match))).toBeNull();
});

test('desfazer gol com assistência remove os dois eventos e preserva substituições posteriores',()=>{
    const events=[{type:'goal',actionId:'g',playerId:'1'},{type:'assist',actionId:'g',playerId:'2'},{type:'substitution',playerInId:'3'},{type:'redCards',actionId:'r',playerId:'2'}];
    const next=removeTimelineAction(events,'g');
    expect(next.map(e=>e.type)).toEqual(['substitution','redCards']);
    expect(deriveStatsFromTimeline(next)['2'].redCards).toBe(1);
});

test('editor descarta estatistica orfa quando ha escalacao ou eventos validos', () => {
    const corrupted={...match,playerStats:{...match.playerStats,ghost:{goals:4},bench:{goals:0}}};
    expect(getEditableMatchPlayers(corrupted).map(p=>p.id).sort()).toEqual(['1','2','3']);
    expect(Object.keys(initialMatchStats(corrupted)).sort()).toEqual(['1','2','3']);
});
