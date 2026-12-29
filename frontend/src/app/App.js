import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import AppNoticeHost from '../components/AppNoticeHost';
import React, { lazy, Suspense } from 'react';
import AppHeader from './AppHeader';
import { APP_VIEWS } from './views';

import { useTranslation } from '../utils/useTranslation';
import { useAppActions } from '../hooks/useAppActions';
import { useAppBootstrap } from '../hooks/useAppBootstrap';
import AppContent from './AppContent';
const AppModals = lazy(() => import('./AppModals'));

const App = () => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const { t } = useTranslation();
    const { state, setters } = useAppBootstrap();
    const actions = useAppActions({ state, setters, t });
    const group = state.userGroups.find(item => item.id === state.activeGroupId);
    const ready = state.user && !state.isLoading && !state.bootstrapError && state.playerProfile && group;
    const hasModal = state.isPlayerModalOpen || state.playerToDelete || state.matchToDelete || state.sessionToDelete || state.groupToLeave || state.peerReviewPlayer || state.editingMatch;

    return (
        <div className="app-bg rdp-shell">
            <AppNoticeHost/><AppHeader group={ready ? group : null} playerProfile={state.playerProfile} onGroups={()=>actions.navigateToView(APP_VIEWS.DASHBOARD)} onProfile={actions.openMyProfileModal}/>
            <div className="rdp-content">
                <Suspense fallback={<div className="rdp-loading" role="status">{tr("Carregando tela…")}</div>}><AppContent state={{ ...state, ...setters }} actions={actions} t={t} /></Suspense>
                {state.user && !state.isLoading && !state.bootstrapError && !!hasModal && <Suspense fallback={<div className="rdp-modal-loading" role="status">{tr("Carregando…")}</div>}><AppModals key={state.user.uid} state={state} setters={setters} actions={actions} t={t} /></Suspense>}
            </div>
        </div>
    );
};

export default App;

