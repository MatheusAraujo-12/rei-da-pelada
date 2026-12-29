import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React,{useContext,useState} from 'react';
import {LucideArrowLeft,LucideChevronRight,LucideEye,LucideEyeOff,LucideFileText,LucideKeyRound,LucideLanguages,LucidePalette,LucideShieldCheck,LucideX} from 'lucide-react';
import {changePassword} from '../../services/api/authApi';
import {validatePasswordStrength} from '../../utils/security/passwordPolicy';
import {LegalContent} from '../legal/LegalContent';
import {legalDocuments} from '../legal/legalDocuments';
import {SettingsContext,SUPPORTED_LOCALES} from '../../context/SettingsContext';
import {THEMES} from '../../context/themeCatalog';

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
    const {t:tr,language:uiLocale}=useUiTranslation();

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
        <p>{preview?tr("Use valores fictícios nesta prévia. Nenhuma senha será enviada."):tr("Confirme sua senha atual para proteger sua conta.")}</p>
        <PasswordField id="settings-current-password" label={tr("Senha atual")} kind="current-password" value={current} onChange={setCurrent} disabled={busy} visible={visible}/>
        <PasswordField id="settings-new-password" label={tr("Nova senha")} kind="new-password" value={next} onChange={setNext} disabled={busy} visible={visible}/>
        <PasswordField id="settings-confirm-password" label={tr("Confirmar nova senha")} kind="new-password" value={confirmation} onChange={setConfirmation} disabled={busy} visible={visible}/>
        <button type="button" className="rdp-home-link" disabled={busy} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<LucideEyeOff size={17}/>:<LucideEye size={17}/>} {visible?tr("Ocultar senhas"):tr("Mostrar senhas")}</button>
        <p className="text-sm text-gray-300">{tr("Use pelo menos 8 caracteres, incluindo uma letra maiúscula, uma minúscula e um número.")}</p>
        {error&&<p role="alert" className="rdp-settings-error">{tr(error)}</p>}{success&&<p role="status" className="rdp-settings-success">{tr(success)}</p>}
        <button className="rdp-primary w-full" type="submit" disabled={busy}>{busy?tr("Alterando…"):tr("Alterar senha")}</button>
    </form>;
}
const Row=({icon:Icon,title,detail,onClick,children})=>{
  const interior=<><span className="rdp-settings-row-icon"><Icon size={21}/></span><span className="rdp-settings-row-copy"><strong>{title}</strong>{detail&&<small>{detail}</small>}</span>{onClick?<LucideChevronRight size={19}/>:children}</>;
  return onClick?<button type="button" className="rdp-settings-row" onClick={onClick}>{interior}</button>:<div className="rdp-settings-row">{interior}</div>;
};
function SettingsDialog({onClose,preview}){
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [page,setPage]=useState('main'),[busy,setBusy]=useState(false);
    const settings=useContext(SettingsContext);
    const theme=settings?.preferences?.theme||'champions';
    const header=page==='main'?'Configurações':page==='password'?'Alterar senha':legalDocuments[page].title;
    return <div className="rdp-dialog-overlay rdp-settings-overlay fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={tr(header)}>
        <div className="rdp-dialog rdp-settings-dialog">
            <header className="rdp-settings-header">{page!=='main'&&<button className="rdp-settings-icon" type="button" aria-label={tr("Voltar às configurações")} disabled={busy} onClick={()=>setPage('main')}><LucideArrowLeft size={20}/></button>}<div><h2>{tr(header)}</h2>{page==='main'&&<p>{tr("Conta e informações do aplicativo")}</p>}</div><button type="button" className="rdp-settings-icon" aria-label={tr("Fechar configurações")} disabled={busy} onClick={onClose}><LucideX size={20}/></button></header>
            <div className="rdp-settings-body">
            {page==='main'?<>
                <section className="rdp-settings-section"><h3>{tr("Conta")}</h3><Row icon={LucideKeyRound} title={tr("Alterar senha")} detail={tr("Atualize sua senha de acesso")} onClick={()=>setPage('password')}/></section>
                <section className="rdp-settings-section"><h3>{tr("Aparência e idioma")}</h3><div className="rdp-settings-theme-picker" role="group" aria-label={tr("Tema do aplicativo")}><div className="rdp-settings-theme-title"><LucidePalette size={20}/>{" "+tr("Tema")}</div>{THEMES.map(option=><button type="button" key={option.id} className="rdp-settings-theme-option" aria-pressed={option.id===theme} onClick={()=>settings?.setPreferences(old=>({...old,theme:option.id}))}><span className="rdp-theme-swatch" style={{background:`linear-gradient(90deg,${option.colors[0]} 50%,${option.colors[1]} 50%)`}}/><span className="rdp-settings-row-copy"><strong>{tr(option.name)}</strong><small>{tr(option.detail)}</small></span>{option.id===theme&&<span className="rdp-theme-selected">{tr("Ativo")}</span>}</button>)}</div><div className="rdp-settings-theme-picker" role="group" aria-label={tr("Idioma")}><div className="rdp-settings-theme-title"><LucideLanguages size={20}/> {tr("Idioma")}</div>{SUPPORTED_LOCALES.map(locale=><button type="button" key={locale} className="rdp-settings-theme-option" aria-pressed={locale===uiLocale} onClick={()=>settings?.setPreferences(old=>({...old,language:locale}))}><span className="rdp-settings-row-copy"><strong>{{"pt-BR":"Português (Brasil)","en-US":"English","es-ES":"Español"}[locale]}</strong></span>{locale===uiLocale&&<span className="rdp-theme-selected">{tr("Ativo")}</span>}</button>)}</div></section>
                <section className="rdp-settings-section"><h3>{tr("Informações legais")}</h3><Row icon={LucideShieldCheck} title={tr("Política de privacidade")} detail={tr("Como seus dados são utilizados")} onClick={()=>setPage('privacy')}/><Row icon={LucideFileText} title={tr("Termos de uso e regras")} detail={tr("Regras de convivência e utilização")} onClick={()=>setPage('terms')}/></section>
            </>:page==='password'?<PasswordChange preview={preview} onBusy={setBusy}/>:<LegalContent kind={page}/>}
            </div>
            <footer className="rdp-settings-footer"><button type="button" className="rdp-secondary w-full" disabled={busy} onClick={page==='main'?onClose:()=>setPage('main')}>{page==='main'?tr("Fechar"):tr("Voltar")}</button></footer>
        </div>
    </div>;
}
export default function UserSettingsPanel({isOpen,onClose,preview=false}){return isOpen?<SettingsDialog onClose={onClose} preview={preview}/>:null;}
