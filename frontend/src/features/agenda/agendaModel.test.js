import * as model from './agendaModel';
test('confirmações são ordenadas sem duplicar jogadores, com excedentes na espera',()=>{
  expect(typeof model.buildAttendance).toBe('function');
  const result=model.buildAttendance({capacity:2},[
    {playerId:'c',status:'confirmed',confirmedAt:30},
    {playerId:'a',status:'confirmed',confirmedAt:10},
    {playerId:'b',status:'confirmed',confirmedAt:20},
    {playerId:'d',status:'declined',confirmedAt:5},
  ],['a','b','c','d']);
  expect(result.confirmed.map(x=>x.playerId)).toEqual(['a','b']);
  expect(result.waiting.map(x=>x.playerId)).toEqual(['c']);
  expect(result.declined.map(x=>x.playerId)).toEqual(['d']);
});
test('sorteio usa quem fez check-in antes dos que ainda não chegaram',()=>{
  expect(typeof model.getDraftPlayerIds).toBe('function');
  const rows={confirmed:[{playerId:'a'},{playerId:'b',checkedInAt:30}],waiting:[{playerId:'c',checkedInAt:20}]};
  expect(model.getDraftPlayerIds(rows)).toEqual(['c','b','a']);
  expect(model.getArrivalPlayerIds(rows)).toEqual(['c','b']);
});
test('evento exige data futura, local e capacidade válida',()=>{
  expect(typeof model.validateEvent).toBe('function');
  expect(model.validateEvent({startsAt:100,location:'Campo',capacity:10},200)).not.toBeNull();
  expect(model.validateEvent({startsAt:300,location:'Campo',capacity:10},200)).not.toBeNull();
  expect(model.validateEvent({startsAt:300,location:'Campo',capacity:10,googlePlaceId:'place'},200)).toBeNull();
});
test('mensalistas ganham prioridade apenas quando configurada',()=>{
    const rows=[{playerId:'a',status:'confirmed',confirmedAt:10},{playerId:'b',status:'confirmed',confirmedAt:20}];
    expect(model.buildAttendance({capacity:1},rows,['a','b']).confirmed[0].playerId).toBe('a');
    expect(model.buildAttendance({capacity:1},rows,['a','b'],{priorityPolicy:'monthly',monthlyPlayerIds:['b']}).confirmed[0].playerId).toBe('b');
});
test('o check-in próprio abre uma hora antes e não funciona em pelada encerrada',()=>{
    const startsAt=10000000,event={startsAt,status:'scheduled'};
    expect(model.canSelfCheckIn(event,startsAt-3600001)).toBe(false);
    expect(model.canSelfCheckIn(event,startsAt-3600000)).toBe(true);
    expect(model.canSelfCheckIn(event,startsAt+86400001)).toBe(false);
    expect(model.canSelfCheckIn({...event,status:'completed'},startsAt)).toBe(false);
});
