import React from 'react';

import { SettingsProvider } from '../context/SettingsContext';

const AppProviders = ({ children }) => (
    <SettingsProvider>
        {children}
    </SettingsProvider>
);

export default AppProviders;
