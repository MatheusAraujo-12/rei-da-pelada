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
