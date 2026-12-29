import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import AgendaScreen from './AgendaScreen';
import {loadMatchFlowState} from '../matches/services/matchLocalStorage';
vi.mock('../club/clubRepository',()=>({subscribeGroup:(_,cb)=>{cb({});return ()=>{};}}));
const api=vi.hoisted(()=>({attendance:vi.fn(),save:vi.fn()}));
vi.mock('./agendaRepository',()=>({
  subscribeEvents:(_,callback)=>{callback([{id:'event1',startsAt:Date.now()+3600000,location:'Campo Central',capacity:2,status:'scheduled'}]);return ()=>{};},
  subscribeAttendance:(_,__,callback)=>{callback([{playerId:'a',status:'confirmed',confirmedAt:10},{playerId:'b',status:'confirmed',confirmedAt:20,checkedInAt:30}]);return ()=>{};},
  recordAttendance:api.attendance,saveEvent:api.save,
}));
const players=[{id:'a',name:'Ana'},{id:'b',name:'Bia'},{id:'c',name:'Caio'}];
beforeEach(()=>{localStorage.clear();api.attendance.mockReset();api.attendance.mockResolvedValue(undefined);});
test('administrador prepara escalação a partir da lista, com prioridade de check-in',()=>{
  const onStartMatch=vi.fn();
  render(<AgendaScreen groupId="g" userId="a" groupName="Equipe" players={players} isAdmin onStartMatch={onStartMatch}/>);
  expect(screen.getByText('Campo Central')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Preparar escalação/i}));
  expect(onStartMatch).toHaveBeenCalledOnce();
  expect(loadMatchFlowState('g').config).toMatchObject({selectedPlayerIds:['b','a'],scheduledEventId:'event1'});
});
test('integrante confirma presença mas não pode iniciar escalação',async()=>{
  render(<AgendaScreen groupId="g" userId="c" groupName="Equipe" players={players} isAdmin={false}/>);
  expect(screen.queryByRole('button',{name:/Preparar escalação/i})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Confirmar presença/i}));
  expect(api.attendance).toHaveBeenCalledWith(expect.objectContaining({playerId:'c',eventId:'event1',status:'confirmed'}));
  await screen.findByText('Lista atualizada.');
});
