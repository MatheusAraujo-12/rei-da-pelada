import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, { useState } from 'react';

import * as authApi from '../../services/api/authApi';
import {LegalDialog} from '../legal/LegalContent';
import { validatePasswordStrength } from '../../utils/security/passwordPolicy';

const AuthScreen = ({ t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [legal,setLegal]=useState(null);
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleAuthAction = async (event) => {
        event?.preventDefault();
        if (loading) return;
        if (!email || !password) {
            setError(t('Por favor, preencha o e-mail e a senha.'));
            return;
        }

        if (!isLogin) {
            const passwordError = validatePasswordStrength(password);
            if (passwordError) {
                setError(t(passwordError));
                return;
            }
        }

        setLoading(true);
        setError('');
        setInfo('');

        try {
            if (isLogin) {
                await authApi.signIn(email, password);
            } else {
                await authApi.register({ email, password });
            }
        } catch (err) {
            console.error('Erro de autenticação:', err);
            setError(isLogin
                ? t('Falha no login. Verifique suas credenciais.')
                : t('Falha no registo. O e-mail pode já estar em uso.'));
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async () => {
        if (!email) {
            setError(t('Informe seu e-mail para recuperar a senha.'));
            return;
        }

        setError('');
        setInfo('');

        try {
            await authApi.sendPasswordReset(email);
            setInfo(t('Enviamos um e-mail com instruções para redefinir sua senha.'));
        } catch (err) {
            console.error('Erro ao enviar reset de senha:', err);
            setError(t('Não foi possível enviar o e-mail de redefinição. Verifique o e-mail informado.'));
        }
    };

    return (
        <main className="mx-auto w-full max-w-md min-h-[65dvh] flex flex-col justify-center py-8 px-3 sm:px-5 text-white">
            <div className="mb-8 text-center">
                <img src="/logo192.png" alt="Rei da Pelada" className="mx-auto w-24 h-24 object-contain mb-5" />
                <h2 className="text-3xl font-black tracking-tight">{isLogin ? tr("Bem-vindo de volta") : tr("Entre para o jogo")}</h2>
                <p className="text-sm text-gray-400 mt-2">{isLogin ? tr("Acesse sua conta para continuar.") : tr("Crie sua conta para organizar suas peladas.")}</p>
            </div>
            <form onSubmit={handleAuthAction} className="space-y-5" aria-busy={loading}>
                {error && <p role="alert" className="bg-red-950/70 border border-red-800 text-red-200 p-3 rounded-xl text-sm">{tr(error)}</p>}
                {info && <p role="status" className="bg-emerald-950/70 border border-emerald-800 text-emerald-200 p-3 rounded-xl text-sm">{info}</p>}
                <div className="space-y-2">
                    <label htmlFor="auth-email" className="block text-sm font-semibold">{tr("E-mail")}</label>
                    <input id="auth-email" name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required disabled={loading} placeholder={tr("seu@email.com")} value={email}
                        onChange={event=>setEmail(event.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3.5 text-base text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none disabled:opacity-60"/>
                </div>
                <div className="space-y-2">
                    <label htmlFor="auth-password" className="block text-sm font-semibold">{tr("Senha")}</label>
                    <div className="flex items-center border border-gray-700 rounded-xl bg-gray-900 focus-within:ring-2 focus-within:ring-yellow-400">
                        <input id="auth-password" name="password" type={showPassword?'text':'password'} autoComplete={isLogin?'current-password':'new-password'} required disabled={loading} value={password} onChange={event=>setPassword(event.target.value)} placeholder={tr("Sua senha")} className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-base text-white focus:outline-none disabled:opacity-60"/>
                        <button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?tr("Ocultar senha"):tr("Mostrar senha")} aria-pressed={showPassword} className="min-h-11 px-3 text-xs text-yellow-300 font-semibold focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-lg">{showPassword?tr("Ocultar"):tr("Mostrar")}</button>
                    </div>
                    {isLogin && <div className="text-right"><button type="button" onClick={handleResetPassword} disabled={loading} className="min-h-11 text-sm text-gray-300 hover:text-yellow-400 rounded focus-visible:ring-2 focus-visible:ring-yellow-400">{tr("Esqueci minha senha")}</button></div>}
                </div>
                <button type="submit" disabled={loading} className="w-full min-h-12 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-extrabold py-3 transition-colors active:scale-[0.99] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-white">{loading?tr("Aguarde..."):isLogin?tr("Entrar"):tr("Criar conta")}</button>
            </form>
            <button type="button" disabled={loading} onClick={()=>{setIsLogin(value=>!value);setPassword('');setShowPassword(false);setError('');setInfo('');}} className="mt-6 py-3 text-sm text-gray-300 hover:text-yellow-400 focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-lg">{isLogin?tr("Ainda não tem uma conta? Criar conta"):tr("Já tem uma conta? Entrar")}</button>
            <div className="rdp-auth-legal"><button type="button" onClick={()=>setLegal('privacy')}>{tr("Política de privacidade")}</button><span aria-hidden="true">·</span><button type="button" onClick={()=>setLegal('terms')}>{tr("Termos de uso")}</button></div>
            {legal&&<LegalDialog kind={legal} onClose={()=>setLegal(null)}/>}
        </main>
    );
};
export default AuthScreen;
