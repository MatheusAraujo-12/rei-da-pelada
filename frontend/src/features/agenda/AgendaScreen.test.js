import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import AgendaScreen from './AgendaScreen';
import {loadMatchFlowState} from '../matches/services/matchLocalStorage';
vi.mock('../club/clubRepository',()=>({subscribeGroup:(_,cb)=>{cb({});return ()=>{};}}));
const api=vi.hoisted(()=>({attendance:vi.fn(),save:vi.fn(),rows:[]}));
vi.mock('./agendaRepository',()=>({
  subscribeEvents:(_,callback)=>{callback([{id:'event1',startsAt:Date.now()+1800000,location:'Campo Central',capacity:2,status:'scheduled'}]);return ()=>{};},
  subscribeAttendance:(_,__,callback)=>{callback(api.rows);return ()=>{};},
  recordAttendance:api.attendance,saveEvent:api.save,
}));
const players=[{id:'a',name:'Ana'},{id:'b',name:'Bia'},{id:'c',name:'Caio'}];
beforeEach(()=>{localStorage.clear();api.attendance.mockReset();api.attendance.mockResolvedValue(undefined);api.rows=[{playerId:'a',status:'confirmed',confirmedAt:10},{playerId:'b',status:'confirmed',confirmedAt:20,checkedInAt:30}];});
test('administrador prepara escalação a partir da lista, com prioridade de check-in',()=>{
  const onStartMatch=vi.fn();
  render(<AgendaScreen groupId="g" userId="a" groupName="Equipe" players={players} isAdmin onStartMatch={onStartMatch}/>);
  expect(screen.getByText('Campo Central')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Preparar escalação/i}));
  expect(onStartMatch).toHaveBeenCalledOnce();
  expect(loadMatchFlowState('g').config).toMatchObject({selectedPlayerIds:['b','a'],scheduledEventId:'event1'});
  expect(loadMatchFlowState('g').config.arrivalPlayerIds).toEqual(['b']);
  expect(screen.getByRole('button',{name:'Preparar por ordem de chegada'})).toBeDisabled();
});
test('integrante confirma presença mas não pode iniciar escalação',async()=>{
  render(<AgendaScreen groupId="g" userId="c" groupName="Equipe" players={players} isAdmin={false}/>);
  expect(screen.queryByRole('button',{name:/Preparar escalação/i})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Preparar por ordem de chegada'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Confirmar presença/i}));
  expect(api.attendance).toHaveBeenCalledWith(expect.objectContaining({playerId:'c',eventId:'event1',status:'confirmed'}));
  await screen.findByText('Lista atualizada.');
});
test('prepara por chegada incluindo jogador da espera, sem incluir quem apenas confirmou',()=>{
  api.rows.push({playerId:'c',status:'confirmed',confirmedAt:40,checkedInAt:25});
  const onStartMatch=vi.fn();
  render(<AgendaScreen groupId="g" userId="a" groupName="Equipe" players={players} isAdmin onStartMatch={onStartMatch}/>);
  expect(screen.getByText('1. Caio')).toBeInTheDocument();
  expect(screen.getByText('2. Bia')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Preparar por ordem de chegada'}));
  expect(onStartMatch).toHaveBeenCalledOnce();
  expect(loadMatchFlowState('g').config).toMatchObject({setupMode:'arrival',arrivalPlayerIds:['c','b'],selectedPlayerIds:['c','b','a']});
});
test('admin pode registrar a chegada de quem não confirmou',async()=>{
  render(<AgendaScreen groupId="g" userId="a" players={players} isAdmin/>);
  fireEvent.change(screen.getByRole('combobox',{name:'Adicionar jogador'}),{target:{value:'c'}});
  fireEvent.click(screen.getByRole('button',{name:'Registrar chegada'}));
  expect(api.attendance).toHaveBeenCalledWith(expect.objectContaining({playerId:'c',status:'confirmed',checkIn:true}));
  await screen.findByText('Lista atualizada.');
});
test('jogador registra a própria chegada sem depender do administrador',async()=>{
  render(<AgendaScreen groupId="g" userId="c" players={players} isAdmin={false}/>);
  fireEvent.click(screen.getByRole('button',{name:'Cheguei!'}));
  expect(api.attendance).toHaveBeenCalledWith(expect.objectContaining({playerId:'c',status:'confirmed',checkIn:true}));
  await screen.findByText('Lista atualizada.');
});
