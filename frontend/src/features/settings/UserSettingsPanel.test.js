import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import UserSettingsPanel from './UserSettingsPanel';
const api=vi.hoisted(()=>({changePassword:vi.fn()}));
vi.mock('../../services/api/authApi',()=>({changePassword:api.changePassword}));
beforeEach(()=>{api.changePassword.mockReset().mockResolvedValue(undefined);});
const openForm=()=>{render(<UserSettingsPanel isOpen onClose={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:/Alterar senha/}));};
const fill=(current,next,confirm)=>{fireEvent.change(screen.getByLabelText('Senha atual'),{target:{value:current}});fireEvent.change(screen.getByLabelText('Nova senha'),{target:{value:next}});fireEvent.change(screen.getByLabelText('Confirmar nova senha'),{target:{value:confirm}});};
test('configurações exibem somente tema oficial, idioma disponível e documentos navegáveis',()=>{
  render(<UserSettingsPanel isOpen onClose={()=>{}}/>);
  expect(screen.getByText('Clássico esportivo')).toBeInTheDocument();
  expect(screen.queryByText(/Aurora/)).toBeNull();
  expect(screen.getByText('Português (Brasil)')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Política de privacidade/}));
  expect(screen.getByRole('heading',{name:'Política de privacidade'})).toBeInTheDocument();
  expect(screen.getByText(/Versão de homologação/)).toBeInTheDocument();
  expect(screen.getByText(/Matheus Pablo de Melo Araujo/)).toHaveTextContent('naoresponder.reidapelada@gmail.com');
  fireEvent.click(screen.getByRole('button',{name:'Voltar'}));
  fireEvent.click(screen.getByRole('button',{name:/Termos de uso e regras/}));
  expect(screen.getByRole('heading',{name:'Termos de uso e regras'})).toBeInTheDocument();
  expect(screen.getByText(/Matheus Pablo de Melo Araujo/)).toHaveTextContent('naoresponder.reidapelada@gmail.com');
});
test('valida confirmação antes de autenticar',()=>{
  openForm();fill('SenhaAtual1','NovaSenha2','OutraSenha2');fireEvent.click(screen.getByRole('button',{name:'Alterar senha'}));expect(screen.getByRole('alert')).toHaveTextContent('As senhas não coincidem.');expect(api.changePassword).not.toHaveBeenCalled();
});
test('envia senha atual e nova, limpa os campos no sucesso',async()=>{
  openForm();fill('SenhaAtual1','NovaSenha2','NovaSenha2');fireEvent.click(screen.getByRole('button',{name:'Alterar senha'}));
  await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Senha alterada com sucesso.'));
  expect(api.changePassword).toHaveBeenCalledWith({currentPassword:'SenhaAtual1',newPassword:'NovaSenha2'});
  expect(screen.getByLabelText('Senha atual')).toHaveValue('');expect(screen.getByLabelText('Nova senha')).toHaveValue('');
});
test('não altera senha quando a credencial atual falha',async()=>{
  api.changePassword.mockRejectedValue({code:'auth/invalid-credential'});
  openForm();fill('SenhaAtual1','NovaSenha2','NovaSenha2');fireEvent.click(screen.getByRole('button',{name:'Alterar senha'}));
  await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('A senha atual não confere.'));
  expect(screen.queryByRole('status')).toBeNull();
});
test('prévia não faz chamadas reais de alteração de senha',async()=>{
  render(<UserSettingsPanel isOpen preview onClose={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:/Alterar senha/}));fill('SenhaAtual1','NovaSenha2','NovaSenha2');fireEvent.click(screen.getByRole('button',{name:'Alterar senha'}));await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Nenhuma senha real foi alterada.'));expect(api.changePassword).not.toHaveBeenCalled();
});
test('configurações abrem como sobreposição fixa, sem ocupar espaço no painel',()=>{
  const close=vi.fn();
  const {rerender}=render(<UserSettingsPanel isOpen={false} onClose={close}/>);
  expect(screen.queryByRole('dialog')).toBeNull();
  rerender(<UserSettingsPanel isOpen onClose={close}/>);
  const dialog=screen.getByRole('dialog',{name:'Configurações'});
  expect(dialog).toHaveClass('rdp-settings-overlay','fixed','inset-0');
  expect(dialog).not.toHaveClass('rdp-dialog-sheet');
  expect(dialog).toHaveAttribute('aria-modal','true');
  fireEvent.click(screen.getByRole('button',{name:'Fechar configurações'}));
  expect(close).toHaveBeenCalledTimes(1);
});
