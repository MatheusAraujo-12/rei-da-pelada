import React,{useState} from 'react';
import {LucideArrowLeft,LucideChevronRight,LucideEye,LucideEyeOff,LucideFileText,LucideKeyRound,LucideLanguages,LucidePalette,LucideShieldCheck,LucideX} from 'lucide-react';
import {changePassword} from '../../services/api/authApi';
import {validatePasswordStrength} from '../../utils/security/passwordPolicy';
import {LegalContent} from '../legal/LegalContent';
import {legalDocuments} from '../legal/legalDocuments';

export const passwordErrorMessage=code=>{
    switch(code){
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
        case 'auth/invalid-login-credentials': return 'A senha atual não confere. Tente novamente.';
        case 'auth/weak-password': return 'A nova senha não atende aos requisitos de segurança.';
        case 'auth/too-many-requests': return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
        case 'auth/network-request-failed': return 'Sem conexão. Verifique a internet e tente novamente.';
        case 'auth/requires-recent-login':
        case 'auth/user-token-expired':
        case 'auth/no-current-user': return 'Sua sessão expirou. Entre novamente na conta.';
        case 'auth/password-provider-unavailable': return 'Esta conta não utiliza autenticação por senha de e-mail.';
        default:return 'Não foi possível alterar a senha. Tente novamente.';
    }
};
function PasswordField({id,label,value,onChange,kind,disabled,visible}){
    return <label htmlFor={id} className="rdp-settings-field"><span>{label}</span><input id={id} type={visible?'text':'password'} autoComplete={kind} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} required/></label>;
}
function PasswordChange({preview,onBusy}){
    const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirmation,setConfirmation]=useState('');
    const [visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
    const submit=async e=>{
        e.preventDefault();if(busy)return;
        setError('');setSuccess('');
        if(!current){setError('Informe sua senha atual.');return;}
        const problem=validatePasswordStrength(next);
        if(problem){setError(problem);return;}
        if(next===current){setError('Escolha uma senha diferente da atual.');return;}
        if(next!==confirmation){setError('As senhas não coincidem.');return;}
        setBusy(true);onBusy(true);
        try{
            if(!preview)await changePassword({currentPassword:current,newPassword:next});
            setSuccess(preview?'Demonstração concluída. Nenhuma senha real foi alterada.':'Senha alterada com sucesso.');
            setCurrent('');setNext('');setConfirmation('');setVisible(false);
        }catch(err){setError(passwordErrorMessage(err?.code));setCurrent('');}
        finally{setBusy(false);onBusy(false);}
    };
    return <form className="rdp-settings-form" onSubmit={submit} aria-busy={busy}>
        <p>{preview?'Use valores fictícios nesta prévia. Nenhuma senha será enviada.':'Confirme sua senha atual para proteger sua conta.'}</p>
        <PasswordField id="settings-current-password" label="Senha atual" kind="current-password" value={current} onChange={setCurrent} disabled={busy} visible={visible}/>
        <PasswordField id="settings-new-password" label="Nova senha" kind="new-password" value={next} onChange={setNext} disabled={busy} visible={visible}/>
        <PasswordField id="settings-confirm-password" label="Confirmar nova senha" kind="new-password" value={confirmation} onChange={setConfirmation} disabled={busy} visible={visible}/>
        <button type="button" className="rdp-home-link" disabled={busy} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<LucideEyeOff size={17}/>:<LucideEye size={17}/>} {visible?'Ocultar senhas':'Mostrar senhas'}</button>
        <p className="text-sm text-gray-300">Use pelo menos 8 caracteres, incluindo uma letra maiúscula, uma minúscula e um número.</p>
        {error&&<p role="alert" className="rdp-settings-error">{error}</p>}{success&&<p role="status" className="rdp-settings-success">{success}</p>}
        <button className="rdp-primary w-full" type="submit" disabled={busy}>{busy?'Alterando…':'Alterar senha'}</button>
    </form>;
}
const Row=({icon:Icon,title,detail,onClick,children})=>{
  const interior=<><span className="rdp-settings-row-icon"><Icon size={21}/></span><span className="rdp-settings-row-copy"><strong>{title}</strong>{detail&&<small>{detail}</small>}</span>{onClick?<LucideChevronRight size={19}/>:children}</>;
  return onClick?<button type="button" className="rdp-settings-row" onClick={onClick}>{interior}</button>:<div className="rdp-settings-row">{interior}</div>;
};
function SettingsDialog({onClose,preview}){
    const [page,setPage]=useState('main'),[busy,setBusy]=useState(false);
    const header=page==='main'?'Configurações':page==='password'?'Alterar senha':legalDocuments[page].title;
    return <div className="rdp-dialog-overlay rdp-settings-overlay fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={header}>
        <div className="rdp-dialog rdp-settings-dialog">
            <header className="rdp-settings-header">{page!=='main'&&<button className="rdp-settings-icon" type="button" aria-label="Voltar às configurações" disabled={busy} onClick={()=>setPage('main')}><LucideArrowLeft size={20}/></button>}<div><h2>{header}</h2>{page==='main'&&<p>Conta e informações do aplicativo</p>}</div><button type="button" className="rdp-settings-icon" aria-label="Fechar configurações" disabled={busy} onClick={onClose}><LucideX size={20}/></button></header>
            <div className="rdp-settings-body">
            {page==='main'?<>
                <section className="rdp-settings-section"><h3>Conta</h3><Row icon={LucideKeyRound} title="Alterar senha" detail="Atualize sua senha de acesso" onClick={()=>setPage('password')}/></section>
                <section className="rdp-settings-section"><h3>Aparência e idioma</h3><Row icon={LucidePalette} title="Tema" detail="Clássico esportivo"><span className="rdp-theme-swatch" aria-label="Verde e dourado"/></Row><Row icon={LucideLanguages} title="Idioma" detail="Português (Brasil)"/></section>
                <section className="rdp-settings-section"><h3>Informações legais</h3><Row icon={LucideShieldCheck} title="Política de privacidade" detail="Como seus dados são utilizados" onClick={()=>setPage('privacy')}/><Row icon={LucideFileText} title="Termos de uso e regras" detail="Regras de convivência e utilização" onClick={()=>setPage('terms')}/></section>
            </>:page==='password'?<PasswordChange preview={preview} onBusy={setBusy}/>:<LegalContent kind={page}/>}
            </div>
            <footer className="rdp-settings-footer"><button type="button" className="rdp-secondary w-full" disabled={busy} onClick={page==='main'?onClose:()=>setPage('main')}>{page==='main'?'Fechar':'Voltar'}</button></footer>
        </div>
    </div>;
}
export default function UserSettingsPanel({isOpen,onClose,preview=false}){return isOpen?<SettingsDialog onClose={onClose} preview={preview}/>:null;}
