import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React from 'react';
import { navigationItems } from './AppNavigation';

export default function AppBottomNav({ currentView, isAdminOfActiveGroup, onNavigate, onOpenSessions, t }) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const items = navigationItems(isAdminOfActiveGroup, onNavigate, onOpenSessions, t);
    return <nav className="rdp-bottom-nav" aria-label={tr("Navegação principal")}>
        {items.map(({key,icon:Icon,label,action}) => <button type="button" key={key} aria-current={currentView===key?'page':undefined} onClick={action}>
            <span className="rdp-tab-icon"><Icon size={21} strokeWidth={currentView===key?2.5:1.8}/></span><span>{label}</span>
        </button>)}
    </nav>;
}
