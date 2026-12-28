import React from 'react';
import { LucideCalendar, LucideHistory, LucideSwords, LucideTrophy, LucideUsers, LucideUsers2 } from 'lucide-react';

import { APP_VIEWS } from './views';

const AppBottomNav = ({
    currentView,
    isAdminOfActiveGroup,
    onNavigate,
    onOpenSessions,
    t,
}) => {
    const items = isAdminOfActiveGroup
        ? [
            { key: APP_VIEWS.AGENDA, icon: LucideCalendar, label: t("Agenda"), action: () => onNavigate(APP_VIEWS.AGENDA) },
            { key: APP_VIEWS.PLAYERS,    icon: LucideUsers,        label: t('Elenco'),    action: () => onNavigate(APP_VIEWS.PLAYERS) },
            { key: APP_VIEWS.MATCH,      icon: LucideSwords,       label: t('Jogo'), action: () => onNavigate(APP_VIEWS.MATCH) },
            { key: APP_VIEWS.SESSIONS,   icon: LucideCalendar, LucideHistory,      label: t('Sessões'), action: onOpenSessions },
            { key: APP_VIEWS.HALL_OF_FAME, icon: LucideTrophy,     label: t('Hall'),    action: () => onNavigate(APP_VIEWS.HALL_OF_FAME) },
            { key: APP_VIEWS.GROUP,      icon: LucideUsers2,       label: t('Grupo'),   action: () => onNavigate(APP_VIEWS.GROUP) },
        ]
        : [
            { key: APP_VIEWS.AGENDA, icon: LucideCalendar, label: t("Agenda"), action: () => onNavigate(APP_VIEWS.AGENDA) },
            { key: APP_VIEWS.PLAYERS,    icon: LucideUsers,    label: t('Elenco'),    action: () => onNavigate(APP_VIEWS.PLAYERS) },
            { key: APP_VIEWS.SESSIONS,   icon: LucideCalendar, LucideHistory,  label: t('Sessões'), action: onOpenSessions },
            { key: APP_VIEWS.HALL_OF_FAME, icon: LucideTrophy, label: t('Hall'),    action: () => onNavigate(APP_VIEWS.HALL_OF_FAME) },
            { key: APP_VIEWS.GROUP,      icon: LucideUsers2,   label: t('Grupo'),   action: () => onNavigate(APP_VIEWS.GROUP) },
        ];

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-50 sm:hidden bg-gray-950/95 backdrop-blur-md border-t border-gray-800 shadow-2xl">
            <div className="flex items-stretch h-16">
                {items.map(({ key, icon: Icon, label, action }) => {
                    const isActive = currentView === key;
                    return (
                        <button
                            key={key}
                            onClick={action}
                            className={`flex-1 flex flex-col items-center justify-center gap-1 py-2 transition-colors active:bg-gray-800/60 ${
                                isActive
                                    ? 'text-yellow-400'
                                    : 'text-gray-500 hover:text-gray-300'
                            }`}
                        >
                            <div className={`relative flex items-center justify-center ${isActive ? 'after:absolute after:-bottom-1 after:left-1/2 after:-translate-x-1/2 after:w-1 after:h-1 after:rounded-full after:bg-yellow-400' : ''}`}>
                                <Icon size={isActive ? 22 : 20} strokeWidth={isActive ? 2.5 : 1.8} />
                            </div>
                            <span className={`text-[9px] font-semibold leading-none tracking-wide ${isActive ? 'text-yellow-400' : ''}`}>
                                {label}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} />
        </nav>
    );
};

export default AppBottomNav;
