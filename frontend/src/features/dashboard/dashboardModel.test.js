import {isGroupAdmin,personalStats} from './dashboardModel';
test('administração pertence ao grupo, não à conta',()=>{
  expect(isGroupAdmin({createdBy:'u'},'u')).toBe(true);
  expect(isGroupAdmin({createdBy:'v',members:['u']},'u')).toBe(false);
  expect(isGroupAdmin({createdBy:'v',members:['u'],admins:['u']},'u')).toBe(true);
  expect(isGroupAdmin({createdBy:'v',members:[],admins:['u']},'u')).toBe(false);
});
test('estatísticas acumulam somente a participação do jogador por grupo',()=>{
  const a={id:'m',playerStats:{u:{goals:2},v:{goals:9}}},b={id:'m',teams:{teamA:[{id:'u'}],teamB:[]},playerStats:{u:{assists:1}}};
  expect(personalStats([[a,a,{id:'x',playerStats:{v:{goals:3}}}],[b]],'u')).toEqual({matches:2,goals:2,assists:1,tackles:0,saves:0,dribbles:0});
});
