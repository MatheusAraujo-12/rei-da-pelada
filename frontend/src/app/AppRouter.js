import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

import App from './App';
import ResetPasswordScreen from '../features/auth/ResetPasswordScreen';
import '../styles/app-shell.css';

const AppRouter = () => (
    <BrowserRouter>
        <Routes>
            <Route path="/reset-password" element={<ResetPasswordScreen t={(key) => key} />} />
            <Route path="/*" element={<App />} />
        </Routes>
    </BrowserRouter>
);

export default AppRouter;
