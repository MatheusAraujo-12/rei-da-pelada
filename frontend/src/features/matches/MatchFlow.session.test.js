import React from 'react';
import {render,screen,fireEvent,waitFor,within} from '@testing-library/react';
import MatchFlow from './MatchFlow';
import {loadMatchFlowState,saveMatchFlowConfig} from './services/matchLocalStorage';
import {players} from '../../preview/designPreviewFixtures';
vi.mock('../../services/api/matchApi',()=>({
 subscribeToLiveMatch:({onChange})=>{onChange(null);return ()=>{};},
 syncLiveMatch:async({liveMatchState})=>liveMatchState,removeLiveMatch:async()=>{},
}));
vi.mock('../../services/api/playerApi',()=>({}));
const t=x=>x;
const click=name=>fireEvent.click(screen.getByRole('button',{name}));
const finish=()=>{click('Encerrar partida');const dialog=screen.getByRole('dialog',{name:'Encerrar partida?'});fireEvent.click(within(dialog).getByRole('button',{name:'Confirmar'}));};
test('encerra cada partida separadamente, preserva resultados, rotaciona equipes e só salva a noite ao confirmar',async()=>{
 localStorage.clear();
 const groupId='test-multiple';
 saveMatchFlowConfig(groupId,{selectedPlayerIds:players.slice(0,6).map(p=>p.id),numberOfTeams:3,playersPerTeam:2,setupMode:'auto',matchDurationMin:10,streakLimit:2});
 const onMatchEnd=vi.fn(async(data,id)=>({...data,id})),onSessionEnd=vi.fn(async data=>({id:'night',...data}));
 const {container}=render(<MatchFlow players={players} groupId={groupId} currentUserId="admin" onMatchEnd={onMatchEnd} onSessionEnd={onSessionEnd} t={t}/>);
 click('Iniciar Pelada');
 click('Começar primeira partida');
 expect(screen.getByRole('button',{name:'Ajustar cronômetro'})).toHaveTextContent('10:00');
 const roster1=[...container.querySelectorAll('.rdp-live-player strong')].map(n=>n.textContent);
 fireEvent.click(container.querySelector('.rdp-live-player'));
 click('Gol');
 click(/Sem Assistência/);
 finish();
 await screen.findByRole('heading',{name:'Fim da Partida'});
 expect(onMatchEnd).toHaveBeenCalledTimes(1);expect(onSessionEnd).not.toHaveBeenCalled();
 expect(screen.getByText('Pelada em andamento')).toBeInTheDocument();
 expect(screen.getByText('1 partida concluída')).toBeInTheDocument();
 expect(loadMatchFlowState(groupId).session.step).toBe('post_game');
 expect(onMatchEnd.mock.calls[0][0].score).toEqual({teamA:1,teamB:0});
 click('Começar Próxima Partida');
 expect(screen.getByRole('button',{name:'Ajustar cronômetro'})).toHaveTextContent('10:00');
 const roster2=[...container.querySelectorAll('.rdp-live-player strong')].map(n=>n.textContent);
 expect(roster2).not.toEqual(roster1);
 finish();await screen.findByRole('heading',{name:'Fim da Partida'});
 expect(onMatchEnd).toHaveBeenCalledTimes(2);expect(onSessionEnd).not.toHaveBeenCalled();
 expect(screen.getByText('2 partidas concluídas')).toBeInTheDocument();
 expect(onMatchEnd.mock.calls[1][0].score).toEqual({teamA:0,teamB:0});
 click('Encerrar Pelada');
 const dialog=screen.getByRole('dialog',{name:'Encerrar Pelada?'});
 fireEvent.click(within(dialog).getByRole('button',{name:'Cancelar'}));
 expect(onSessionEnd).not.toHaveBeenCalled();
 click('Encerrar Pelada');
 fireEvent.click(within(screen.getByRole('dialog',{name:'Encerrar Pelada?'})).getByRole('button',{name:'Confirmar'}));
 await waitFor(()=>expect(onSessionEnd).toHaveBeenCalledTimes(1));
 expect(onSessionEnd.mock.calls[0][0].matches).toHaveLength(2);
 expect(onSessionEnd.mock.calls[0][0].matchIds[0]).not.toBe(onSessionEnd.mock.calls[0][0].matchIds[1]);
 await screen.findByRole('button',{name:'Iniciar Pelada'});
});

test('montagem por chegada usa check-ins reais e preserva a ordem e as reservas',()=>{
 localStorage.clear();
 const groupId='arrival';
 const order=[players[4],players[2],players[0],players[3],players[1]].map(p=>p.id);
 saveMatchFlowConfig(groupId,{setupMode:'arrival',selectedPlayerIds:players.map(p=>p.id),arrivalPlayerIds:order,scheduledEventId:'event',numberOfTeams:2,playersPerTeam:2});
 render(<MatchFlow players={players} groupId={groupId} currentUserId="admin" onMatchEnd={vi.fn()} onSessionEnd={vi.fn()} t={t}/>);
 fireEvent.change(screen.getByRole('searchbox',{name:'Pesquisar jogadores'}),{target:{value:'nome inexistente'}});
 expect(screen.getByText('Nenhum jogador encontrado.')).toBeInTheDocument();
 click('Iniciar Pelada');
 const session=loadMatchFlowState(groupId).session;
 expect(session.allTeams[0].map(p=>p.id)).toEqual(order.slice(0,2));
 expect(session.allTeams[1].map(p=>p.id)).toEqual(order.slice(2,4));
 expect(session.allTeams.flat().map(p=>p.id)).toEqual(order);
});
