import React, {createContext,useEffect,useMemo,useState} from 'react';
import {normalizeTheme,THEMES} from './themeCatalog';
export const SUPPORTED_LOCALES=['pt-BR','en-US','es-ES'];
const SETTINGS_STORAGE_KEY='rei-da-pelada:user-preferences';
export const normalizePreferences=stored=>({...(stored&&typeof stored==='object'?stored:{}),theme:normalizeTheme(stored?.theme),language:SUPPORTED_LOCALES.includes(stored?.language)?stored.language:'pt-BR'});
export const SettingsContext=createContext();
export const SettingsProvider=({children})=>{
    const [preferences,setStoredPreferences]=useState(()=>{
        try{return normalizePreferences(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)));}
        catch{return normalizePreferences(null);}
    });
    const value=useMemo(()=>({preferences,setPreferences:next=>setStoredPreferences(old=>normalizePreferences(typeof next==='function'?next(old):next))}),[preferences]);
    useEffect(()=>{
        try{localStorage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify(preferences));}catch{/* armazenamento indisponível */}
        document.body.classList.remove(...THEMES.map(theme=>'theme-'+theme.id));
        document.body.classList.add('theme-'+preferences.theme);
        document.documentElement.lang=preferences.language;
    },[preferences]);
    return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};
