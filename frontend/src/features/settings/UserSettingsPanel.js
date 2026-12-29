import React, { useEffect, useState, useContext } from 'react';
import { LucideX, LucidePalette, LucideLanguages, LucideBellRing, LucideFileText, LucideShieldCheck } from 'lucide-react';
import { useTranslation } from '../../utils/useTranslation';
import { SettingsContext } from '../../context/SettingsContext';

const THEME_OPTIONS = [
    { id: 'champions', label: 'Champions (padrão)' },
    { id: 'classic-dark', label: 'Clássico Escuro' },
    { id: 'aurora', label: 'Aurora Neon' },
];

const LANGUAGE_OPTIONS = [
    { id: 'pt-BR', label: 'Português (Brasil)' },
    { id: 'en-US', label: 'English (US)' },
    { id: 'es-ES', label: 'Espanhol' },
];

const DEFAULT_PREFERENCES = {
    theme: 'champions',
    language: 'pt-BR',
    notifications: true,
    autoSync: true,
};

const UserSettingsPanel = ({ isOpen, onClose }) => {
    const { preferences, setPreferences } = useContext(SettingsContext);
    const [formState, setFormState] = useState(preferences || DEFAULT_PREFERENCES);
    const { t } = useTranslation();

    useEffect(() => {
        if (isOpen) {
            setFormState({ ...DEFAULT_PREFERENCES, ...(preferences || {}) });
        }
    }, [isOpen, preferences]);

    if (!isOpen) return null;

    const handleSelect = (key, value) => {
        setFormState((prev) => ({ ...prev, [key]: value }));
    };

    const handleToggle = (key) => {
        setFormState((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSave = () => {
        setPreferences(formState);
        onClose();
    };

    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-8" role="dialog" aria-modal="true" aria-label="Configurações">
            <div className="rdp-dialog rdp-dialog-legacy relative w-full max-w-3xl overflow-hidden rounded-3xl border border-gray-700 bg-[#111111] shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.06),transparent_60%)]" />
                <div className="relative p-6 sm:p-8 text-white space-y-8 max-h-[85vh] overflow-y-auto">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-bold text-white">{t('Configurações')}</h2>
                            <p className="mt-1 text-sm text-gray-400">{t('Personalize sua experiência: tema, idioma e preferências gerais.')}</p>
                        </div>
                        <button
                            onClick={onClose}
                            aria-label="Fechar painel de configurações"
                            className="rounded-full border border-gray-700 bg-gray-900/80 p-2 text-white transition hover:border-yellow-400 hover:text-yellow-400"
                        >
                            <LucideX className="w-5 h-5" />
                        </button>
                    </div>

                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-white">
                            <LucidePalette className="w-5 h-5 text-yellow-400" />
                            <h3 className="text-lg font-semibold">{t('Tema')}</h3>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {THEME_OPTIONS.map((option) => {
                                const isActive = formState.theme === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => handleSelect('theme', option.id)}
                                        className={`rounded-2xl border px-4 py-3 text-left transition shadow-sm active:scale-95 ${
                                            isActive
                                                ? 'border-yellow-400 bg-yellow-900/20 shadow-yellow-400/10'
                                                : 'border-gray-700 bg-gray-900/70 hover:border-yellow-500 hover:bg-gray-900/85'
                                        }`}
                                    >
                                        <p className="text-sm font-semibold text-white">{t(option.label)}</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {t(option.id === 'champions' && 'Tons inspirados nos grandes jogos europeus.')}
                                            {t(option.id === 'classic-dark' && 'Layout escuro discreto para baixa luminosidade.')}
                                            {t(option.id === 'aurora' && 'Gradientes vibrantes com contraste elevado.')}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-white">
                            <LucideLanguages className="w-5 h-5 text-yellow-400" />
                            <h3 className="text-lg font-semibold">{t('Idioma')}</h3>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            {LANGUAGE_OPTIONS.map((option) => {
                                const isActive = formState.language === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => handleSelect('language', option.id)}
                                        className={`rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95 ${
                                            isActive
                                                ? 'border-yellow-400 bg-yellow-900/20 text-white'
                                                : 'border-gray-700 bg-gray-900/70 text-gray-400 hover:border-yellow-400 hover:text-white'
                                        }`}
                                    >
                                        {t(option.label)}
                                    </button>
                                );
                            })}
                        </div>
                        <p className="text-xs text-gray-600">
                            {t('O idioma selecionado será aplicado gradualmente conforme novos conteúdos forem traduzidos.')}
                        </p>
                    </section>

                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-white">
                            <LucideBellRing className="w-5 h-5 text-yellow-400" />
                            <h3 className="text-lg font-semibold">{t('Preferências')}</h3>
                        </div>
                        <div className="space-y-3">
                            <label className="flex items-start gap-3 rounded-2xl border border-gray-700 bg-gray-900/70 p-4 text-sm text-gray-300 transition hover:border-yellow-500 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(formState.notifications)}
                                    onChange={() => handleToggle('notifications')}
                                    className="mt-1 h-4 w-4 rounded border-gray-700 bg-transparent text-yellow-400 focus:ring-yellow-400"
                                />
                                <span>
                                    <span className="font-semibold text-white block">{t('Notificações futuras')}</span>
                                    <span className="text-xs text-gray-500">{t('Seja avisado quando novos recursos forem lançados.')}</span>
                                </span>
                            </label>
                            <label className="flex items-start gap-3 rounded-2xl border border-gray-700 bg-gray-900/70 p-4 text-sm text-gray-300 transition hover:border-yellow-500 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(formState.autoSync)}
                                    onChange={() => handleToggle('autoSync')}
                                    className="mt-1 h-4 w-4 rounded border-gray-700 bg-transparent text-yellow-400 focus:ring-yellow-400"
                                />
                                <span>
                                    <span className="font-semibold text-white block">{t('Sincronizar dados automaticamente')}</span>
                                    <span className="text-xs text-gray-500">{t('Recomendada para manter estatísticas e histórico sempre atualizados.')}</span>
                                </span>
                            </label>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-white">
                            <LucideFileText className="w-5 h-5 text-yellow-400" />
                            <h3 className="text-lg font-semibold">{t('Documentação')}</h3>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                className="flex items-center justify-between rounded-2xl border border-gray-700 bg-gray-900/70 px-4 py-3 text-left text-sm text-gray-300 transition hover:border-yellow-500"
                            >
                                <span className="flex items-center gap-3">
                                    <LucideShieldCheck className="w-5 h-5 text-yellow-400" />
                                    {t('Política de dados (breve)')}
                                </span>
                                <span className="text-xs text-gray-600">Em breve</span>
                            </button>
                            <button
                                type="button"
                                className="flex items-center justify-between rounded-2xl border border-gray-700 bg-gray-900/70 px-4 py-3 text-left text-sm text-gray-300 transition hover:border-yellow-500"
                            >
                                <span className="flex items-center gap-3">
                                    <LucideFileText className="w-5 h-5 text-yellow-400" />
                                    {t('Termos de uso e regras (breve)')}
                                </span>
                                <span className="text-xs text-gray-600">Em breve</span>
                            </button>
                        </div>
                        <p className="text-xs text-gray-600">
                            {t('Estes documentos aparecerão aqui assim que forem publicados. Fique atento as atualizações!')}
                        </p>
                    </section>

                    <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-gray-700 bg-gray-900/70 px-4 py-2 text-sm font-semibold text-gray-300 transition hover:border-yellow-400 hover:text-white active:scale-95"
                        >
                            {t('Cancelar')}
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            className="rounded-lg bg-yellow-400 hover:bg-yellow-300 px-5 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
                        >
                            {t('Salvar preferências')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserSettingsPanel;
