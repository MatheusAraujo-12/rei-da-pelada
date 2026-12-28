import React from 'react';
import { LucideArrowLeft, LucideCalendar, LucideHistory, LucideSwords, LucideTrophy, LucideUsers, LucideShield } from 'lucide-react';
import { APP_VIEWS } from './views';

export const navigationItems = (admin, onNavigate, onOpenSessions, t) => [
    { key: APP_VIEWS.AGENDA, icon: LucideCalendar, label: t('Agenda'), action: () => onNavigate(APP_VIEWS.AGENDA) },
    { key: APP_VIEWS.PLAYERS, icon: LucideUsers, label: t('Elenco'), action: () => onNavigate(APP_VIEWS.PLAYERS) },
    ...(admin ? [{ key: APP_VIEWS.MATCH, icon: LucideSwords, label: t('Jogo'), action: () => onNavigate(APP_VIEWS.MATCH) }] : []),
    { key: APP_VIEWS.SESSIONS, icon: LucideHistory, label: t('Sessões'), action: onOpenSessions },
    { key: APP_VIEWS.HALL_OF_FAME, icon: LucideTrophy, label: t('Ranking'), action: () => onNavigate(APP_VIEWS.HALL_OF_FAME) },
    { key: APP_VIEWS.GROUP, icon: LucideShield, label: t('Grupo'), action: () => onNavigate(APP_VIEWS.GROUP) },
];

const AppNavigation = ({ currentView, previousView, isAdminOfActiveGroup, onBack, onNavigate, onOpenSessions, t }) => {
    const items = navigationItems(isAdminOfActiveGroup, onNavigate, onOpenSessions, t);
    if (isAdminOfActiveGroup) items.push({key: APP_VIEWS.HISTORY, icon: LucideHistory, label: t('Histórico'), action: () => onNavigate(APP_VIEWS.HISTORY)});
    return <nav className="rdp-desktop-nav" aria-label="Navegação do grupo">
        <button className="rdp-nav-back" onClick={() => onBack(previousView)} aria-label={t('Voltar')}><LucideArrowLeft size={20}/></button>
        {items.map(({key,icon:Icon,label,action}) => <button type="button" key={key} aria-current={currentView===key?'page':undefined} onClick={action}><Icon size={19} strokeWidth={1.9}/><span>{label}</span></button>)}
    </nav>;
};
export default AppNavigation;
