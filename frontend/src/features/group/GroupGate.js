import React, { useState } from 'react';
import { LucideArrowLeft, LucideLogIn, LucidePlusCircle } from 'lucide-react';

import * as groupApi from '../../services/api/groupApi';

const GroupGate = ({ user, playerProfile, onGroupAssociated, onBackToDashboard, t }) => {
    const [mode, setMode] = useState('select');
    const [groupName, setGroupName] = useState('');
    const [joinId, setJoinId] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleCreateGroup = async () => {
        if (!groupName.trim() || !user || loading || !playerProfile) return;
        setLoading(true);
        setError('');
        try {
            const result = await groupApi.createNewGroup({ user, playerProfile, groupName });
            onGroupAssociated(result.groupIds || [result.groupId]);
        } catch (exception) {
            console.error('Erro ao criar grupo:', exception);
            setError(t('Não foi possível criar o grupo. Verifique o console para mais detalhes.'));
        } finally {
            setLoading(false);
        }
    };

    const handleJoinGroup = async () => {
        if (!joinId.trim() || !user || loading || !playerProfile) return;
        setLoading(true);
        setError('');
        try {
            const result = await groupApi.joinExistingGroup({ user, playerProfile, groupId: joinId.trim() });
            if (!result.groupExists) {
                setError(t('Grupo não encontrado. Verifique o ID.'));
                return;
            }
            if(result.approvalPending){setError('Solicitação enviada. Após aprovação, tente entrar novamente.');return;}
            if(result.approvalRejected){setError('Solicitação recusada. Entre em contato com o administrador.');return;}
            onGroupAssociated(result.groupIds || [joinId.trim()]);
        } catch (exception) {
            console.error('Erro ao entrar no grupo:', exception);
            setError(t('Ocorreu um erro ao tentar entrar no grupo. Verifique o console.'));
        } finally {
            setLoading(false);
        }
    };

    const inputClass = 'w-full rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-white placeholder-gray-500 focus:border-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/40 transition';
    const primaryBtn = 'w-full rounded-xl bg-yellow-400 hover:bg-yellow-300 py-3 font-bold text-black shadow-lg shadow-yellow-400/20 transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed';
    const secondaryBtn = 'w-full rounded-xl border border-gray-700 bg-transparent py-3 text-sm font-semibold text-gray-400 hover:border-yellow-400 hover:text-yellow-400 transition-colors active:scale-95';

    const renderMode = () => {
        switch (mode) {
            case 'create':
                return (
                    <>
                        <h2 className="text-2xl font-extrabold text-white">{t('Criar Novo Grupo')}</h2>
                        <p className="text-sm text-gray-400 mb-6">
                            {t('De um nome para o grupo e convide a galera com o ID gerado automaticamente.')}
                        </p>
                        <div className="space-y-2 text-left">
                            <label className="text-xs font-semibold uppercase tracking-widest text-yellow-400">{t('Nome do grupo')}</label>
                            <input
                                type="text"
                                placeholder={t('Nome do Grupo')}
                                value={groupName}
                                onChange={e => setGroupName(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleCreateGroup()}
                                className={inputClass}
                            />
                        </div>
                        <div className="mt-6 space-y-3">
                            <button onClick={handleCreateGroup} disabled={loading} className={primaryBtn}>
                                {loading ? t('Criando...') : t('Confirmar')}
                            </button>
                            <button onClick={() => { setMode('select'); setError(''); }} className={secondaryBtn}>
                                <span className="flex items-center justify-center gap-2">
                                    <LucideArrowLeft className="h-4 w-4" /> {t('Voltar')}
                                </span>
                            </button>
                        </div>
                    </>
                );

            case 'join':
                return (
                    <>
                        <h2 className="text-2xl font-extrabold text-white">{t('Entrar em um Grupo')}</h2>
                        <p className="text-sm text-gray-400 mb-6">
                            {t('Cole o ID compartilhado pelo administrador para fazer parte da turma.')}
                        </p>
                        <div className="space-y-2 text-left">
                            <label className="text-xs font-semibold uppercase tracking-widest text-yellow-400">{t('ID do grupo')}</label>
                            <input
                                type="text"
                                placeholder={t('Cole o ID do Grupo')}
                                value={joinId}
                                onChange={e => setJoinId(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleJoinGroup()}
                                className={inputClass}
                            />
                        </div>
                        <div className="mt-6 space-y-3">
                            <button onClick={handleJoinGroup} disabled={loading} className={primaryBtn}>
                                {loading ? t('Entrando...') : t('Entrar')}
                            </button>
                            <button onClick={() => { setMode('select'); setError(''); }} className={secondaryBtn}>
                                <span className="flex items-center justify-center gap-2">
                                    <LucideArrowLeft className="h-4 w-4" /> {t('Voltar')}
                                </span>
                            </button>
                        </div>
                    </>
                );

            default:
                return (
                    <>
                        <h2 className="text-2xl font-extrabold text-white">{t('Junte-se a uma pelada!')}</h2>
                        <p className="text-gray-400 mb-8">
                            {t('Crie um grupo para organizar suas partidas ou entre com um ID de convite ja existente.')}
                        </p>
                        <div className="grid gap-3">
                            <button
                                onClick={() => setMode('create')}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 py-3 font-bold text-black shadow-lg shadow-yellow-400/20 transition-all hover:-translate-y-0.5 active:scale-95"
                            >
                                <LucidePlusCircle className="h-5 w-5" />
                                {t('Criar grupo')}
                            </button>
                            <button
                                onClick={() => setMode('join')}
                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-700 bg-gray-900/60 py-3 font-semibold text-white hover:border-yellow-400 hover:text-yellow-400 transition-all active:scale-95"
                            >
                                <LucideLogIn className="h-5 w-5" />
                                {t('Entrar com ID')}
                            </button>
                            {onBackToDashboard && (
                                <button
                                    onClick={onBackToDashboard}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-800 py-3 text-sm font-semibold text-gray-500 hover:border-gray-600 hover:text-gray-300 transition-all active:scale-95 mt-1"
                                >
                                    <LucideArrowLeft className="h-4 w-4" />
                                    {t('Cancelar e voltar')}
                                </button>
                            )}
                        </div>
                    </>
                );
        }
    };

    return (
        <div className="flex min-h-[60vh] items-center justify-center px-4">
            <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-gray-700 bg-[#111111] p-8 text-white shadow-2xl shadow-black/60">
                {/* Subtle yellow tint overlay */}
                <div className="pointer-events-none absolute inset-0 rounded-2xl"
                    style={{ background: 'radial-gradient(60% 40% at 50% 0%, rgba(251,191,36,0.06) 0%, transparent 70%)' }} />

                <div className="relative space-y-4 text-center">
                    {error && (
                        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                            {error}
                        </div>
                    )}
                    {renderMode()}
                </div>
            </div>
        </div>
    );
};

export default GroupGate;
