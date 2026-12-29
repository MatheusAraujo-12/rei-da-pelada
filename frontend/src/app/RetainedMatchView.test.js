import React from 'react';
import {render,screen,fireEvent,act} from '@testing-library/react';
import RetainedMatchView from './RetainedMatchView';
import LivePreview from '../preview/LivePreview';
import {useMatchClock} from '../features/matches/hooks/useMatchClock';
const players=[{id:'a',name:'Ana',position:'Atacante'},{id:'b',name:'Bia',position:'Goleiro'}];
const ids=new Set(['a','b']);
const tr=x=>x;
const Demo=({visible})=><RetainedMatchView visible={visible}><LivePreview players={players} initialIds={ids} duration={10} visible={visible} onEnd={()=>{}} t={tr}/></RetainedMatchView>;

beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(100000);});
afterEach(()=>vi.useRealTimers());

test('prévia: cronômetro continua após sair do jogo e voltar; pausa fica preservada',()=>{
 const {rerender}=render(<Demo visible/>);
 const time=()=>screen.getByRole('button',{name:'Ajustar cronômetro'});
 expect(time()).toHaveTextContent('10:00');
 fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
 act(()=>vi.setSystemTime(112000));
 rerender(<Demo visible={false}/>);
 expect(screen.queryByRole('button',{name:'Ajustar cronômetro'})).toBeNull();
 act(()=>vi.setSystemTime(165000));
 rerender(<Demo visible/>);
 expect(time()).toHaveTextContent('08:55');
 fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
 rerender(<Demo visible={false}/>);
 act(()=>vi.setSystemTime(285000));
 rerender(<Demo visible/>);
 expect(time()).toHaveTextContent('08:55');
 expect(screen.getByRole('button',{name:'Retomar'})).toBeInTheDocument();
});

test('a sessão retida conserva placar e anotações e não fica acessível em tela oculta',()=>{
 function Match({visible}){
  const [score,setScore]=React.useState(0),[notes,setNotes]=React.useState('');
  return <RetainedMatchView visible={visible}><button onClick={()=>setScore(n=>n+1)}>Gol {score}</button><input aria-label="Anotações" value={notes} onChange={e=>setNotes(e.target.value)}/></RetainedMatchView>;
 }
 const {rerender}=render(<Match visible/>);
 fireEvent.click(screen.getByRole('button',{name:'Gol 0'}));fireEvent.change(screen.getByRole('textbox',{name:'Anotações'}),{target:{value:'Chuva'}});
 rerender(<Match visible={false}/>);expect(screen.queryByRole('button',{name:'Gol 1'})).toBeNull();
 rerender(<Match visible/>);expect(screen.getByRole('button',{name:'Gol 1'})).toBeInTheDocument();expect(screen.getByRole('textbox',{name:'Anotações'})).toHaveValue('Chuva');
});
test('ao retornar depois do fim do tempo, mostra zero e não inicia nova partida',()=>{
 function Clock({visible}){const c=useMatchClock(60,visible);return <><span>{c.timeLeft}</span><button onClick={c.toggle}>{c.isPaused?'Retomar':'Pausar'}</button></>;}
 const {rerender}=render(<Clock visible/>);fireEvent.click(screen.getByRole('button',{name:'Retomar'}));rerender(<Clock visible={false}/>);
 act(()=>vi.setSystemTime(200000));rerender(<Clock visible/>);
 expect(screen.getByText('0')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Retomar'})).toBeInTheDocument();
});
