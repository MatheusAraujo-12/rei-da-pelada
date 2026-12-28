import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

import AppWrapper from './App';
import AppProviders from './app/AppProviders';
import { initNativeApp } from './native/nativeBootstrap';

initNativeApp();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
    <React.StrictMode>
        <AppProviders>
            <AppWrapper />
        </AppProviders>
    </React.StrictMode>
);
