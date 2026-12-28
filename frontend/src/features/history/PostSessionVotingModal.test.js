import React from 'react';
import {render,fireEvent,screen} from '@testing-library/react';
import PostSessionVotingModal from './PostSessionVotingModal';
test('votação não atribui notas automáticas a quem não foi avaliado',async()=>{
  const onSubmit=vi.fn().mockResolvedValue(undefined);
  render(<PostSessionVotingModal isOpen players={[{id:'a',name:'Ana'},{id:'b',name:'Bia'}]} onClose={()=>{}} onSubmit={onSubmit}/>);
  fireEvent.click(screen.getByRole('button',{name:'Ana'}));
  fireEvent.click(screen.getByRole('button',{name:'Enviar'}));
  expect(onSubmit).toHaveBeenCalledWith({mvpId:'a',ratings:{}});
});
