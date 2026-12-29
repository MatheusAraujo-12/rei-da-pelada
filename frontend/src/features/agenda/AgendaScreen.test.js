import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import AgendaScreen from './AgendaScreen';
import {loadMatchFlowState} from '../matches/services/matchLocalStorage';
vi.mock('../club/clubRepository',()=>({subscribeGroup:(_,cb)=>{cb({});return ()=>{};}}));
const api=vi.hoisted(()=>({attendance:vi.fn(),save:vi.fn(),checkIn:vi.fn(),search:vi.fn(),rows:[]}));
vi.mock('./agendaRepository',()=>({
  subscribeEvents:(_,callback)=>{callback([{id:'event1',startsAt:Date.now()+1800000,location:'Campo Central',googlePlaceId:'place1',capacity:2,status:'scheduled'}]);return ()=>{};},
  subscribeAttendance:(_,__,callback)=>{callback(api.rows);return ()=>{};},
  recordAttendance:api.attendance,saveEvent:api.save,checkInAtVenue:api.checkIn,searchPlaces:api.search,getVenue:async()=>({id:'place1',name:'Arena',address:'Endereço do campo'}),
}));
const players=[{id:'a',name:'Ana'},{id:'b',name:'Bia'},{id:'c',name:'Caio'}];
beforeEach(()=>{localStorage.clear();api.attendance.mockReset();api.attendance.mockResolvedValue(undefined);api.checkIn.mockReset();api.checkIn.mockResolvedValue({verified:true});api.search.mockReset();api.search.mockResolvedValue([{id:'place2',name:'Arena Nova',address:'Rua do Campo'}]);api.rows=[{playerId:'a',status:'confirmed',confirmedAt:10},{playerId:'b',status:'confirmed',confirmedAt:20,checkedInAt:30}];});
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
  fireEvent.click(screen.getByRole('button',{name:'Registrar chegada manual'}));
  expect(api.attendance).toHaveBeenCalledWith(expect.objectContaining({playerId:'c',status:'confirmed',checkIn:true}));
  expect(api.checkIn).not.toHaveBeenCalled();
  await screen.findByText('Lista atualizada.');
});
test('quando o GPS é rejeitado não grava chegada por outro caminho',async()=>{
  api.checkIn.mockRejectedValue({details:{reason:'outside-radius'}});
  render(<AgendaScreen groupId="g" userId="c" players={players} isAdmin={false}/>);
  fireEvent.click(screen.getByRole('button',{name:'Cheguei!'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('fora do raio de 30 m');
  expect(api.attendance).not.toHaveBeenCalled();
});
test('endereço selecionado no Google é obrigatório para salvar uma nova pelada',async()=>{
  api.save.mockResolvedValue({id:'new'});
  render(<AgendaScreen groupId="g" userId="a" players={players} isAdmin/>);
  fireEvent.click(screen.getByRole('button',{name:'Marcar pelada'}));
  expect(screen.getByRole('button',{name:'Salvar'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Buscar endereço no Google Maps'),{target:{value:'Arena Nova'}});
  fireEvent.click(screen.getByRole('button',{name:'Buscar endereço'}));
  fireEvent.click(await screen.findByRole('button',{name:/Arena Nova\s*Rua do Campo/}));
  fireEvent.click(screen.getByRole('button',{name:'Salvar'}));
  expect(api.save).toHaveBeenCalledWith(expect.objectContaining({googlePlaceId:'place2',location:'Arena Nova'}));
  await screen.findByText('Pelada agendada!');
});
test('jogador registra a própria chegada sem depender do administrador',async()=>{
  render(<AgendaScreen groupId="g" userId="c" players={players} isAdmin={false}/>);
  fireEvent.click(screen.getByRole('button',{name:'Cheguei!'}));
  expect(api.checkIn).toHaveBeenCalledWith({groupId:'g',eventId:'event1'});
  expect(api.attendance).not.toHaveBeenCalled();
  await screen.findByText('Chegada registrada.');
});
