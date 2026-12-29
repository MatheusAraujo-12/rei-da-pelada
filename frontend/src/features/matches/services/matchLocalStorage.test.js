import * as storage from './matchLocalStorage';
test('retoma grupo com noite ativa mesmo quando nao e o primeiro grupo',()=>{
  localStorage.clear();
  storage.saveMatchFlowSession('g2',{step:'in_game',liveMatchId:'m2',allTeams:[[{id:'a'}],[{id:'b'}]]});
  expect(typeof storage.findResumableGroup).toBe('function');
  expect(storage.findResumableGroup([{id:'g1',createdBy:'u'},{id:'g2',createdBy:'u'}],'u')).toBe('g2');
  expect(storage.findResumableGroup([{id:'g2',createdBy:'other'}],'u')).toBeNull();
});
test('escalação manual parcialmente montada permanece retomável',()=>{
 localStorage.clear();
 storage.saveMatchFlowSession('g',{step:'manual_setup',allTeams:[[{id:'a'}],[]],selectedPlayerIds:['a','b']});
 expect(storage.hasResumableSession('g')).toBe(true);
 expect(storage.loadMatchFlowState('g').session.allTeams[0][0].id).toBe('a');
});
