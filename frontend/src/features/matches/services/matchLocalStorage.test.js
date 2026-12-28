import * as storage from './matchLocalStorage';
test('retoma grupo com noite ativa mesmo quando nao e o primeiro grupo',()=>{
  localStorage.clear();
  storage.saveMatchFlowSession('g2',{step:'in_game',liveMatchId:'m2',allTeams:[[{id:'a'}],[{id:'b'}]]});
  expect(typeof storage.findResumableGroup).toBe('function');
  expect(storage.findResumableGroup([{id:'g1',createdBy:'u'},{id:'g2',createdBy:'u'}],'u')).toBe('g2');
  expect(storage.findResumableGroup([{id:'g2',createdBy:'other'}],'u')).toBeNull();
});
