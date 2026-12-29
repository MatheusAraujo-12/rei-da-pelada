import React from 'react';
import {fireEvent, render, screen, waitFor,within} from '@testing-library/react';
import HallOfFame from './HallOfFame';
import EditMatchModal from './EditMatchModal';

const match = {id:'m', date:new Date(), score:{teamA:1,teamB:0}, teams:{teamA:[{id:'a',name:'João'}],teamB:[{id:'b',name:'Pedro'}]},playerStats:{a:{goals:1},b:{assists:3}}};

test('Hall permite selecionar métrica e localizar participante por nome sem acento',()=>{
    render(<HallOfFame matches={[match]} players={[]}/>);
    fireEvent.click(screen.getByRole('button',{name:'Filtros'}));
    fireEvent.change(screen.getByLabelText('Estatística'),{target:{value:'assists'}});
    fireEvent.change(screen.getByLabelText('Buscar jogador'),{target:{value:'joao'}});
    fireEvent.click(screen.getByRole('button',{name:'Aplicar filtros'}));
    expect(screen.getByText('Nenhum jogador encontrado.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Filtros'}));
    fireEvent.change(screen.getByLabelText('Buscar jogador'),{target:{value:'pedro'}});
    fireEvent.click(screen.getByRole('button',{name:'Aplicar filtros'}));
    expect(screen.queryByText('Nenhum jogador encontrado.')).not.toBeInTheDocument();
});

test('destaques exibem a última pelada concluída e permitem selecionar outra do mesmo dia',()=>{
    const first={...match,id:'first',playerStats:{a:{goals:5}}};
    const second={...match,id:'second',playerStats:{b:{goals:2}}};
    const sessions=[{id:'one',date:new Date(+match.date-60000),matchIds:['first']},{id:'two',date:match.date,matchIds:['second']}];
    render(<HallOfFame matches={[first,second]} players={[]} sessions={sessions}/>);
    const awards=screen.getByRole('region',{name:'Destaques da pelada'});
    expect(within(awards).getByText('Pedro')).toBeInTheDocument();
    expect(within(awards).queryByText('João')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Filtros'}));
    fireEvent.change(screen.getByLabelText('Pelada dos destaques'),{target:{value:'one'}});
    fireEvent.change(screen.getByLabelText('Período'),{target:{value:'all'}});
    fireEvent.click(screen.getByRole('button',{name:'Aplicar filtros'}));
    expect(within(awards).getByText('João')).toBeInTheDocument();
    expect(within(awards).queryByText('Pedro')).not.toBeInTheDocument();
});

test('salva gols contra de jogador histórico e mantém placar manual até confirmação', async()=>{
    const save=vi.fn().mockResolvedValue(undefined);
    render(<EditMatchModal isOpen match={match} players={[]} onSave={save} onClose={()=>{}}/>);
    fireEvent.click(screen.getByRole('button',{name:'Aumentar Gols contra de João'}));
    fireEvent.click(screen.getByRole('button',{name:'Usar este placar'}));
    fireEvent.click(screen.getByRole('button',{name:'Salvar alterações'}));
    await waitFor(()=>expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0]).toMatchObject({matchId:'m',score:{teamA:1,teamB:1},playerStats:{a:{goals:1,ownGoals:1}}});
});

test('mantém editor aberto e exibe erro quando o salvamento falha',async()=>{
    render(<EditMatchModal isOpen match={match} players={[]} onSave={vi.fn().mockRejectedValue(new Error('offline'))} onClose={()=>{}}/>);
    fireEvent.click(screen.getByRole('button',{name:'Salvar alterações'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
});
