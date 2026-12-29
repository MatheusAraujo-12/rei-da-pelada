import { useCallback, useContext } from 'react';
import { SettingsContext } from '../context/SettingsContext';
import { translations } from './translations';

export const useTranslation = () => {
    const { preferences } = useContext(SettingsContext) || {};
    const language = preferences?.language || 'pt-BR';

    const t = useCallback((key) => {
        return translations[language]?.[key] || key;
    }, [language]);

    return { t, language };
};
