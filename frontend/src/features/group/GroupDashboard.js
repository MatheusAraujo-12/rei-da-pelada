import {showAppAlert} from '../../components/AppNoticeHost';
import React, { useEffect, useMemo, useState } from 'react';
import { LucideAward, LucideClipboard, LucideImagePlus, LucideLoader2, LucideShield, LucideUser } from 'lucide-react';

import * as groupApi from '../../services/api/groupApi';

const GroupDashboard = ({ user, groupId, isAdmin, onCrestUpdated, t }) => {
    const [groupData, setGroupData] = useState(null);
    const [groupPlayers, setGroupPlayers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploadingCrest, setUploadingCrest] = useState(false);
    const [crestError, setCrestError] = useState('');

    useEffect(() => {
        if (!groupId) {
            setLoading(false);
            return;
        }

        setLoading(true);
        const unsubscribeGroup = groupApi.subscribeToGroup(groupId, setGroupData);
        const unsubscribePlayers = groupApi.subscribeToGroupPlayers(groupId, (players) => {
            setGroupPlayers(players);
            setLoading(false);
        }, (error) => {
            console.error(t('Falha ao buscar jogadores do grupo:'), error);
            setLoading(false);
        });

        return () => {
            unsubscribeGroup();
            unsubscribePlayers();
        };
    }, [groupId, t]);

    const crestInputId = useMemo(() => `group-crest-${groupId || 'unknown'}`, [groupId]);

    const handleCopyId = () => {
        if (!groupId) return;
        navigator.clipboard.writeText(groupId).then(() => {
            showAppAlert(t('ID do grupo copiado!'));
        }).catch((error) => {
            console.error(t('Falha ao copiar ID:'), error);
        });
    };

    const handleCrestUpload = async (event) => {
        if (!isAdmin || !groupId) {
            event.target.value = '';
            return;
        }

        const file = event.target.files && event.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setCrestError(t('Escolha um arquivo de imagem (png, jpg, jpeg).'));
            event.target.value = '';
            return;
        }

        const maxBytes = 2.5 * 1024 * 1024;
        if (file.size > maxBytes) {
            setCrestError(t('Escolha uma imagem de ate 2.5MB.'));
            event.target.value = '';
            return;
        }

        setCrestError('');
        setUploadingCrest(true);
        try {
            const crestURL = await groupApi.uploadGroupCrest({
                userId: user.uid,
                groupId,
                file,
            });
            onCrestUpdated?.(groupId, crestURL);
        } catch (error) {
            console.error(t('Falha ao enviar escudo:'), error);
            setCrestError(t('Falha ao enviar o escudo. Tente novamente.'));
        } finally {
            setUploadingCrest(false);
            event.target.value = '';
        }
    };

    const handleRemoveCrest = async () => {
        if (!isAdmin || !groupId) return;
        setCrestError('');
        setUploadingCrest(true);
        try {
            await groupApi.deleteGroupCrest({ groupId });
            onCrestUpdated?.(groupId, null);
        } catch (error) {
            console.error(t('Falha ao remover escudo:'), error);
            setCrestError(t('Falha ao remover o escudo. Tente novamente.'));
        } finally {
            setUploadingCrest(false);
        }
    };

    const handleAdminStatusChange = async (targetUserId, makeAdmin) => {
        try {
            const result = await groupApi.updateGroupAdminStatus({
                actingUserId: user.uid,
                groupId,
                targetUserId,
                makeAdmin,
            });

            if (result?.unauthorized) {
                showAppAlert(t('Apenas o dono do grupo pode gerenciar administradores.'));
                return;
            }
        } catch (error) {
            console.error('Erro ao atualizar admins:', error);
            showAppAlert(t('Falha ao atualizar administradores.'));
        }
    };

    if (loading) {
        return <div className="text-center p-10 text-white">{t('Carregando dados do grupo...')}</div>;
    }

    if (!groupData) {
        return <div className="text-center p-10 text-red-500">{t('Grupo nao encontrado.')}</div>;
    }

    const isOwner = (playerId) => groupData.createdBy === playerId;
    const isPlayerAdmin = (playerId) => groupData.admins?.includes(playerId);
    const crestUrl = groupData.crestURL || '';

    return (
        <div className="rdp-legacy-page max-w-4xl mx-auto p-4 sm:p-7 text-white">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.05),transparent_55%)]" />
            <div className="relative space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                    <div className="relative w-24 h-24 rounded-2xl border border-gray-700 bg-gray-900/80 flex items-center justify-center overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
                        {crestUrl ? (
                            <img src={crestUrl} alt={`${t('Escudo do grupo')} ${groupData.name}`} className="w-full h-full object-cover" />
                        ) : (
                            <LucideShield className="w-14 h-14 text-gray-400" />
                        )}
                    </div>
                    <div className="flex-1 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                            <div>
                                <h2 className="text-3xl font-extrabold text-white">{groupData.name}</h2>
                                <p className="mt-2 text-sm text-gray-400">{t('Compartilhe o ID para trazer novos jogadores.')}</p>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-200">
                                <span className="rounded-full border border-gray-700 bg-gray-900/80 px-3 py-1 font-semibold">{groupPlayers.length} {t('membros')}</span>
                            </div>
                        </div>
                        {crestError && (
                            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">{crestError}</div>
                        )}
                        {isAdmin && (
                            <div className="flex flex-wrap items-center gap-3">
                                <input id={crestInputId} type="file" accept="image/*" className="hidden" onChange={handleCrestUpload} />
                                <label
                                    htmlFor={crestInputId}
                                    className={`inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-900/80 px-4 py-2 text-sm font-semibold text-white transition-colors ${uploadingCrest ? 'cursor-wait opacity-70' : 'cursor-pointer hover:border-yellow-400 hover:text-yellow-400'}`}
                                >
                                    {uploadingCrest ? (
                                        <>
                                            <LucideLoader2 className="h-4 w-4 animate-spin" />
                                            {t('Enviando escudo...')}
                                        </>
                                    ) : (
                                        <>
                                            <LucideImagePlus className="h-4 w-4" />
                                            {t('Atualizar escudo')}
                                        </>
                                    )}
                                </label>
                                {crestUrl && !uploadingCrest && (
                                    <button
                                        onClick={handleRemoveCrest}
                                        className="rounded-lg border border-transparent bg-rose-600/80 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500 active:scale-95"
                                        type="button"
                                    >
                                        {t('Remover escudo')}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500">{t('ID de convite do grupo')}</label>
                    <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-3">
                        <input type="text" readOnly value={groupId} className="w-full rounded-lg border border-gray-700 bg-gray-900/80 px-4 py-3 text-white" />
                        <button onClick={handleCopyId} className="inline-flex items-center justify-center gap-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 px-4 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95" title={t('Copiar ID')}>
                            <LucideClipboard className="h-4 w-4" /> {t('Copiar ID')}
                        </button>
                    </div>
                </div>

                <div>
                    <h3 className="text-2xl font-semibold text-white mb-4">{t('Membros do grupo')}</h3>
                    <div className="space-y-3">
                        {groupPlayers.length > 0 ? (
                            groupPlayers.map((player) => (
                                <div key={player.id} className="rounded-2xl border border-gray-700 bg-gray-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        {isPlayerAdmin(player.id) ? (
                                            isOwner(player.id) ? (
                                                <LucideAward className="text-yellow-300 w-6 h-6" title={t('Dono do grupo')} />
                                            ) : (
                                                <LucideShield className="text-yellow-400 w-6 h-6" title={t('Administrador')} />
                                            )
                                        ) : (
                                            <LucideUser className="text-gray-500 w-6 h-6" />
                                        )}
                                        <span className="text-white font-semibold">{player.name}</span>
                                    </div>
                                    {isAdmin && !isOwner(player.id) && (
                                        <div>
                                            {isPlayerAdmin(player.id) ? (
                                                <button onClick={() => handleAdminStatusChange(player.id, false)} className="text-xs rounded-lg bg-rose-600/80 px-3 py-1.5 font-semibold text-white hover:bg-rose-500 active:scale-95">
                                                    {t('Rebaixar')}
                                                </button>
                                            ) : (
                                                <button onClick={() => handleAdminStatusChange(player.id, true)} className="text-xs rounded-lg bg-emerald-600/80 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 active:scale-95">
                                                    {t('Promover a admin')}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))
                        ) : (
                            <p className="text-gray-500">{t('Ainda nao ha jogadores neste grupo.')}</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GroupDashboard;
