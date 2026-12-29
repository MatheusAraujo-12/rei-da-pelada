import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React,{useEffect,useState} from 'react';
import {LucideInfo,LucideX} from 'lucide-react';
const noticeEvent='rdp-app-notice';
export const showAppAlert = message => window.dispatchEvent(new CustomEvent(noticeEvent,{detail:String(message)}));
export default function AppNoticeHost(){
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [queue,setQueue]=useState([]);
    useEffect(()=>{const receive=event=>setQueue(old=>[...old,event.detail]);window.addEventListener(noticeEvent,receive);return()=>window.removeEventListener(noticeEvent,receive);},[]);
    const close=()=>setQueue(old=>old.slice(1));
    if(!queue.length)return null;
    return <div className="rdp-dialog-overlay fixed inset-0 z-[110]" role="alertdialog" aria-modal="true" aria-label={tr("Aviso")}>
        <div className="rdp-dialog rdp-confirm-dialog"><header className="rdp-action-header"><span className="rdp-dialog-emblem"><LucideInfo size={25}/></span><div className="rdp-action-header-text"><h2>{tr("Aviso")}</h2></div><button type="button" className="rdp-dialog-close" onClick={close} aria-label={tr("Fechar aviso")}><LucideX size={22}/></button></header>
        <p className="rdp-confirm-message">{tr(queue[0])}</p><footer className="rdp-confirm-footer rdp-notice-footer"><button type="button" className="rdp-primary" onClick={close}>{tr("Entendido")}</button></footer></div>
    </div>;
}
