import React from 'react';

import { useTranslation } from '../utils/useTranslation';
import { useAppActions } from '../hooks/useAppActions';
import { useAppBootstrap } from '../hooks/useAppBootstrap';
import AppContent from './AppContent';
import AppModals from './AppModals';

const App = () => {
    const { t } = useTranslation();
    const { state, setters } = useAppBootstrap();
    const actions = useAppActions({ state, setters, t });

    return (
        <div className="app-bg min-h-[100dvh]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <header className="mb-1 sm:mb-6 flex flex-col items-center justify-center text-center pt-2 sm:pt-6 lg:pt-8">
                <h1 className="text-xl sm:text-4xl lg:text-5xl font-black text-white uppercase tracking-widest" style={{ textShadow: '0 0 18px rgba(251,191,36,0.35)' }}>
                    REI DA PELADA
                </h1>
            </header>
            <div className="p-2 sm:p-6 lg:p-8">
                <AppContent state={{ ...state, ...setters }} actions={actions} t={t} />
                {state.user && !state.isLoading && !state.bootstrapError && <AppModals key={state.user.uid} state={state} setters={setters} actions={actions} t={t} />}
            </div>
        </div>
    );
};

export default App;

