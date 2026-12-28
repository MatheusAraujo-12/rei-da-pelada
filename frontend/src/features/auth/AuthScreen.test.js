import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import AuthScreen from './AuthScreen';
const api=vi.hoisted(()=>({signIn:vi.fn(),register:vi.fn(),reset:vi.fn()}));
vi.mock('../../services/api/authApi',()=>({signIn:api.signIn,register:api.register,sendPasswordReset:api.reset}));
beforeEach(()=>{api.signIn.mockReset().mockResolvedValue({});});
test('formulário de login tem labels, preenchimento automático e envio pelo teclado',async()=>{
    render(<AuthScreen t={s=>s}/>);
    const email=screen.getByLabelText('E-mail');const password=screen.getByLabelText('Senha');
    expect(email).toHaveAttribute('autocomplete','email');expect(password).toHaveAttribute('autocomplete','current-password');
    fireEvent.change(email,{target:{value:'jogador@example.com'}});fireEvent.change(password,{target:{value:'senha-segura'}});
    fireEvent.submit(email.closest('form'));
    await waitFor(()=>expect(api.signIn).toHaveBeenCalledWith('jogador@example.com','senha-segura'));
});
test('alternar modo exige redigitar senha e habilita preenchimento de nova senha',()=>{
    render(<AuthScreen t={s=>s}/>);const password=screen.getByLabelText('Senha');
    fireEvent.change(password,{target:{value:'senha'}});fireEvent.click(screen.getByRole('button',{name:'Mostrar senha'}));
    expect(password).toHaveAttribute('type','text');
    fireEvent.click(screen.getByRole('button',{name:/Ainda não tem uma conta/}));
    expect(password).toHaveValue('');expect(password).toHaveAttribute('type','password');expect(password).toHaveAttribute('autocomplete','new-password');
});
