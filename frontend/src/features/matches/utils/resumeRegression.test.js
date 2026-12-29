import {validateLiveMatchState} from './validateLiveMatchState';
import {getLiveMatchPersistenceSignature} from './liveMatchFirestore';
const base = () => ({groupId:'g',matchId:'m1',numberOfTeams:2,allTeams:[[{id:'a'}],[{id:'b'}],[]],timeLeft:60,timeLeftUpdatedAt:10000,isPaused:false,startedAt:10000});
test('a snapshot de outra partida nao pode ser restaurada', () => {
  expect(validateLiveMatchState(base(), {groupId:'g',matchId:'m2'})).toBeNull();
});
test('cronometro conserva a fracao de segundo ao restaurar varias vezes', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(10900);
    const restored = validateLiveMatchState(base());
    vi.setSystemTime(11200);
    const again = validateLiveMatchState(restored);
    expect(again.timeLeft).toBe(59);
    expect(again.timeLeftUpdatedAt).toBe(11000);
  } finally {vi.useRealTimers();}
});
test('ticks naturais nao exigem gravar novamente o estado da partida', () => {
  const state = base();
  expect(getLiveMatchPersistenceSignature(state)).toBe(getLiveMatchPersistenceSignature({...state,timeLeft:59,timeLeftUpdatedAt:11000}));
});

test('encerramento depois de reabrir preserva substituido e exclui reserva e ID fantasma', async () => {
  const mod = await import('./matchTransformers');
  expect(typeof mod.buildFinalMatchParticipants).toBe('function');
  const teams={teamA:[{id:'in',name:'Entrou'}],teamB:[{id:'b',name:'B'}]};
  const allTeams=[teams.teamA,teams.teamB,[{id:'out',name:'Saiu'},{id:'bench',name:'Reserva'}]];
  const final=mod.buildFinalMatchParticipants({teams,allTeams,events:[{type:'substitution',teamKey:'teamA',playerOutId:'out',playerInId:'in'},{type:'goal',teamKey:'teamA',playerId:'ghost'}],playerStats:{out:{goals:1},bench:{goals:2},ghost:{goals:3}}});
  expect(final.teams.teamA.map(p=>p.id).sort()).toEqual(['in','out']);
  expect(Object.keys(final.playerStats).sort()).toEqual(['b','in','out']);
  expect(final.playerStats.out.goals).toBe(1);
});
test('restauração conserva o anchor absoluto mesmo após expirar (sem regravar o relógio)',()=>{
 vi.useFakeTimers();
 try {
 vi.setSystemTime(75000);
 const result=validateLiveMatchState(base(),{preserveClockAnchor:true});
 expect(result.timeLeft).toBe(60);expect(result.timeLeftUpdatedAt).toBe(10000);expect(result.isPaused).toBe(false);
 expect(getLiveMatchPersistenceSignature(result)).toBe(getLiveMatchPersistenceSignature(validateLiveMatchState(base(),{preserveClockAnchor:true})));
 }finally{vi.useRealTimers();}
});
