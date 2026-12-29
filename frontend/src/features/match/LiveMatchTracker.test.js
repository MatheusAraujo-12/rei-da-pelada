import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import LiveMatchTracker from './LiveMatchTracker';
const t=s=>s;
const base={teams:{teamA:[{id:'a',name:'Ana',position:'Meia'}],teamB:[{id:'b',name:'Bia',position:'Goleiro'}]},score:{teamA:2,teamB:1},timeLeft:120,isPaused:false,history:[],playerStats:{a:{goals:2}},t,onEndMatch:vi.fn()};
test('central de jogo abre ação direta do jogador e reservas sem alterar a escalação',()=>{
    const action=vi.fn(),bench=vi.fn(),pause=vi.fn();
    render(<LiveMatchTracker {...base} onPlayerAction={action} openBench={bench} onTogglePause={pause}/>);
    fireEvent.click(screen.getByRole('button',{name:/Ana/}));
    expect(action).toHaveBeenCalledWith(base.teams.teamA[0],'teamA');
    fireEvent.click(screen.getByRole('button',{name:'Reservas'}));
    expect(bench).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
    expect(pause).toHaveBeenCalledOnce();
    expect(screen.getByRole('button',{name:'Desfazer'})).toBeDisabled();
});
import PlayerActionModal from './PlayerActionModal';
import AssistSelectorModal from './AssistSelectorModal';
import SubstitutionModal from './SubstitutionModal';
import ConfirmationModal from '../../components/ConfirmationModal';
test('modal esportivo mantém os comandos de gol, defesa, cartões, troca e substituição',()=>{
    const onStat=vi.fn(),onGoal=vi.fn(),onSwap=vi.fn(),onSubstitute=vi.fn(),onClose=vi.fn();
    render(<PlayerActionModal isOpen player={base.teams.teamB[0]} t={t} onStat={onStat} onGoal={onGoal} onSwap={onSwap} onSubstitute={onSubstitute} onClose={onClose}/>);
    expect(screen.getByRole('dialog',{name:'Registrar evento de Bia'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Gol'}));expect(onGoal).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button',{name:'Defesa'}));expect(onStat).toHaveBeenCalledWith('saves');
    fireEvent.click(screen.getByRole('button',{name:'Cartão vermelho'}));expect(onStat).toHaveBeenCalledWith('redCards');
    fireEvent.click(screen.getByRole('button',{name:'Trocar de time'}));expect(onSwap).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button',{name:'Substituir'}));expect(onSubstitute).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button',{name:'Fechar ações'}));expect(onClose).toHaveBeenCalledOnce();
});
test('seletores continuam enviando o jogador correto e a opção sem assistência',()=>{
    const onSelect=vi.fn(),onConfirm=vi.fn();
    const {rerender}=render(<AssistSelectorModal isOpen teammates={base.teams.teamA} onSelectAssister={onSelect} t={t}/>);
    fireEvent.click(screen.getByRole('button',{name:/Ana/}));expect(onSelect).toHaveBeenCalledWith('a');
    fireEvent.click(screen.getByRole('button',{name:/Sem Assistência/}));expect(onSelect).toHaveBeenCalledWith(null);
    rerender(<SubstitutionModal isOpen playerOut={base.teams.teamB[0]} availableSubs={base.teams.teamA} onConfirm={onConfirm} t={t}/>);
    fireEvent.click(screen.getByRole('button',{name:/Ana/}));expect(onConfirm).toHaveBeenCalledWith(base.teams.teamB[0],base.teams.teamA[0]);
});
test('confirmação de encerramento mantém ação explícita',()=>{
    const onConfirm=vi.fn(),onClose=vi.fn();
    render(<ConfirmationModal isOpen title="Encerrar partida?" message="Confirme o placar" onConfirm={onConfirm} onClose={onClose} t={t}/>);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Confirmar'}));expect(onConfirm).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button',{name:'Cancelar'}));expect(onClose).toHaveBeenCalledOnce();
});
