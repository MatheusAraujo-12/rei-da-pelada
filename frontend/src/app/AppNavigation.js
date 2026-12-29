import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React, { useEffect, useRef, useState } from 'react';
import { LucideArrowLeft, LucideCalendar, LucideHistory, LucideSwords, LucideTrophy, LucideUsers, LucideShield, LucideMenu, LucideX, LucideLayoutGrid, LucideChevronRight, LucideWallet, LucideBell, LucideUserRound, LucideMessageSquare, LucideSettings } from 'lucide-react';
import { APP_VIEWS } from './views';

export const navigationItems = (admin, onNavigate, onOpenSessions, t) => [
    { key: APP_VIEWS.AGENDA, icon: LucideCalendar, label: t('Agenda'), action: () => onNavigate(APP_VIEWS.AGENDA) },
    { key: APP_VIEWS.PLAYERS, icon: LucideUsers, label: t('Elenco'), action: () => onNavigate(APP_VIEWS.PLAYERS) },
    ...(admin ? [{ key: APP_VIEWS.MATCH, icon: LucideSwords, label: t('Jogo'), action: () => onNavigate(APP_VIEWS.MATCH) }] : []),
    { key: APP_VIEWS.HALL_OF_FAME, icon: LucideTrophy, label: t('Ranking'), action: () => onNavigate(APP_VIEWS.HALL_OF_FAME) },
    { key: APP_VIEWS.CAREER, icon: LucideUserRound, label:t('Carreira'), action: () => onNavigate(APP_VIEWS.CAREER) },
    { key: APP_VIEWS.MURAL, icon: LucideMessageSquare, label:t('Mural'), action: () => onNavigate(APP_VIEWS.MURAL) },
    { key: APP_VIEWS.NOTIFICATIONS, icon: LucideBell, label:t('Notificações'), action: () => onNavigate(APP_VIEWS.NOTIFICATIONS) },
    ...(admin ? [{key:APP_VIEWS.FINANCE,icon:LucideWallet,label:t('Financeiro'),action:()=>onNavigate(APP_VIEWS.FINANCE)},{key:APP_VIEWS.ADMIN,icon:LucideSettings,label:t('Administração'),action:()=>onNavigate(APP_VIEWS.ADMIN)}] : []),
    { key: APP_VIEWS.SESSIONS, icon: LucideHistory, label: t('Sessões'), action: onOpenSessions },
    { key: APP_VIEWS.GROUP, icon: LucideShield, label: t('Grupo'), action: () => onNavigate(APP_VIEWS.GROUP) },
    ...(admin ? [{ key: APP_VIEWS.HISTORY, icon: LucideHistory, label: t('Histórico'), action: () => onNavigate(APP_VIEWS.HISTORY) }] : []),
];

export default function AppNavigation({ currentView, previousView, isAdminOfActiveGroup, onBack, onNavigate, onOpenSessions, t }) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [open, setOpen] = useState(false);
    const toggleRef = useRef(null);
    const drawerRef = useRef(null);
    const items = navigationItems(isAdminOfActiveGroup, onNavigate, onOpenSessions, t);
    const primary = items.filter(item => [APP_VIEWS.AGENDA, APP_VIEWS.PLAYERS, APP_VIEWS.MATCH, APP_VIEWS.HALL_OF_FAME].includes(item.key));
    const secondary = items.filter(item => !primary.includes(item));
    const close = () => setOpen(false);

    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const drawer = drawerRef.current;
        drawer?.querySelector('button')?.focus();
        const onKeyDown = event => {
            if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
            if (event.key === 'Tab' && drawer) {
                const buttons = [...drawer.querySelectorAll('button:not(:disabled)')];
                const first = buttons[0], last = buttons[buttons.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', onKeyDown);
            toggleRef.current?.focus();
        };
    }, [open]);

    const choose = action => { close(); action(); };
    const secondaryActive = secondary.some(item => item.key === currentView);

    return <>
        <nav className="rdp-dock" aria-label={tr("Navegação principal")}>
            {primary.map(({key, icon: Icon, label, action}) => <button type="button" key={key} aria-label={label} title={label} aria-current={currentView === key ? 'page' : undefined} onClick={action}>
                <span className="rdp-dock-icon" aria-hidden="true"><Icon size={24} strokeWidth={currentView === key ? 2.5 : 1.8}/></span>
            </button>)}
            <button ref={toggleRef} type="button" className="rdp-dock-menu" aria-label={t('Menu')} title={t('Menu')} aria-expanded={open} aria-controls="rdp-navigation-drawer" aria-current={secondaryActive ? 'page' : undefined} onClick={() => setOpen(true)}>
                <span className="rdp-dock-icon" aria-hidden="true"><LucideMenu size={25} strokeWidth={2}/></span>
            </button>
        </nav>
        {open && <div className="rdp-drawer-layer">
            <div className="rdp-drawer-backdrop" onClick={close} aria-hidden="true"/>
            <aside id="rdp-navigation-drawer" ref={drawerRef} role="dialog" aria-modal="true" aria-label={tr("Menu do grupo")} className="rdp-drawer">
                <div className="rdp-drawer-top"><div className="rdp-brand"><img src="/logo192.png" alt="" width="38" height="38"/><span>rei da<span className="rdp-brand-accent"> pelada</span></span></div><button className="rdp-drawer-close" onClick={close} aria-label={tr("Fechar menu")}><LucideX size={23}/></button></div>
                <div className="rdp-drawer-heading">{tr("Seu grupo")}</div>
                <nav className="rdp-drawer-links" aria-label={tr("Todas as opções")}>
                    {[...primary, ...secondary].map(({key, icon: Icon, label, action}) => <button type="button" key={key} aria-current={currentView === key ? 'page' : undefined} onClick={() => choose(action)}><Icon size={21}/><span>{label}</span><LucideChevronRight size={17}/></button>)}
                </nav>
                <div className="rdp-drawer-footer">
                    <button type="button" onClick={() => choose(() => onNavigate(APP_VIEWS.DASHBOARD))}><LucideLayoutGrid size={21}/><span>{tr("Meu início")}</span><LucideChevronRight size={17}/></button>
                    {previousView && previousView !== currentView && <button type="button" onClick={() => choose(() => onBack(previousView))}><LucideArrowLeft size={21}/><span>{t('Voltar')}</span></button>}
                </div>
            </aside>
        </div>}
    </>;
}