import React from 'react';
import { LucideArrowLeft, LucideCalendar, LucideHistory, LucideSwords, LucideTrophy, LucideUsers } from 'lucide-react';

import { APP_VIEWS } from './views';

const navButtonClass = (isActive) => `py-2 sm:py-3 px-1.5 sm:px-4 font-bold text-[10px] sm:text-sm transition-colors duration-200 flex flex-col items-center gap-0.5 ${isActive ? 'text-yellow-400' : 'text-gray-400 hover:text-yellow-400'}`;

const AppNavigation = ({
    currentView,
    previousView,
    isAdminOfActiveGroup,
    onBack,
    onNavigate,
    onOpenSessions,
    t,
}) => (
    <div className="hidden sm:block sticky top-1 sm:top-4 z-40 mb-3 sm:mb-6 px-2 sm:px-4">
        <nav className="max-w-4xl mx-auto bg-gray-900/90 backdrop-blur-sm border border-gray-700 rounded-xl sm:rounded-2xl shadow-lg flex justify-between items-center px-1 sm:px-2 nav-scroll">
            <button onClick={() => onBack(previousView)} className="py-2 px-2 sm:px-4 font-bold text-[10px] sm:text-sm text-gray-400 hover:text-yellow-400 flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2">
                <LucideArrowLeft size={14} /> <span>{t('Voltar')}</span>
            </button>
            <div className="flex items-center justify-center gap-0 sm:gap-1 px-0.5 flex-nowrap">
                <button onClick={() => onNavigate(APP_VIEWS.AGENDA)} className={navButtonClass(currentView === APP_VIEWS.AGENDA)}><LucideCalendar size={16}/> Agenda</button>
                <button onClick={() => onNavigate(APP_VIEWS.PLAYERS)} className={navButtonClass(currentView === APP_VIEWS.PLAYERS)}>
                    <LucideUsers size={16} /> <span>{t('Time')}</span>
                </button>
                {isAdminOfActiveGroup && (
                    <button onClick={() => onNavigate(APP_VIEWS.MATCH)} className={navButtonClass(currentView === APP_VIEWS.MATCH)}>
                        <LucideSwords size={16} /> <span>{t('Partida')}</span>
                    </button>
                )}
                <button onClick={onOpenSessions} className={navButtonClass(currentView === APP_VIEWS.SESSIONS)}>
                    <LucideHistory size={16} /> <span>{t('Sessões')}</span>
                </button>
                {isAdminOfActiveGroup && (
                    <button onClick={() => onNavigate(APP_VIEWS.HISTORY)} className={navButtonClass(currentView === APP_VIEWS.HISTORY)}>
                        <LucideHistory size={16} /> <span>{t('Hist.')}</span>
                    </button>
                )}
                <button onClick={() => onNavigate(APP_VIEWS.HALL_OF_FAME)} className={navButtonClass(currentView === APP_VIEWS.HALL_OF_FAME)}>
                    <LucideTrophy size={16} /> <span>{t('Fama')}</span>
                </button>
                <button onClick={() => onNavigate(APP_VIEWS.GROUP)} className={navButtonClass(currentView === APP_VIEWS.GROUP)}>
                    <LucideUsers size={16} /> <span>{t('Grupo')}</span>
                </button>
            </div>
            <button onClick={() => onNavigate(APP_VIEWS.DASHBOARD)} className="py-2 px-2 sm:px-4 font-bold text-[10px] sm:text-sm text-gray-400 hover:text-yellow-400 flex flex-col items-center gap-0.5">
                <span>🏠</span><span>{t('Lobby')}</span>
            </button>
        </nav>
    </div>
);

export default AppNavigation;
