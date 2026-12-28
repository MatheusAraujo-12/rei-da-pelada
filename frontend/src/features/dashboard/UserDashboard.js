import React, { useState, useContext } from 'react';
import { LucideUser, LucideArrowRight, LucidePlusCircle, LucideLogOut, LucideDoorOpen, LucideEdit, LucideCheckCircle, LucideSettings } from 'lucide-react';
import UserSettingsPanel from '../settings/UserSettingsPanel';
import { SettingsContext } from '../../context/SettingsContext';

const STARFIELD_PARTICLES = Array.from({ length: 48 }, () => {
    const size = 2 + Math.random() * 2.4;
    return {
        left: Math.random() * 100,
        top: Math.random() * 100,
        size,
        speed: 20 + Math.random() * 16,
        delay: Math.random() * -24,
        opacity: 0.55 + Math.random() * 0.35,
        blur: 0.3 + Math.random() * 1.2,
    };
});

const UserDashboard = ({ playerProfile, groups = [], activeGroupId, onEnterGroup, onGoToGroupGate, onLogout, onLeaveGroup, onEditProfile }) => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const { preferences, setPreferences } = useContext(SettingsContext);

    const handleOpenSettings = () => setIsSettingsOpen(true);
    const handleCloseSettings = () => setIsSettingsOpen(false);

    return (
        <>
            <div className="relative">
            <div className="starfield" aria-hidden="true">
                {STARFIELD_PARTICLES.map((particle, index) => (
                    <span
                        key={index}
                        style={{
                            '--star-left': `${particle.left.toFixed(2)}%`,
                            '--star-top': `${particle.top.toFixed(2)}%`,
                            '--star-size': `${particle.size.toFixed(2)}px`,
                            '--star-speed': `${particle.speed.toFixed(2)}s`,
                            '--star-delay': `${particle.delay.toFixed(2)}s`,
                            '--star-opacity': `${particle.opacity.toFixed(2)}`,
                            '--star-blur': `${particle.blur.toFixed(2)}px`,
                        }}
                    />
                ))}
            </div>

            <div className="relative z-10 space-y-8">
                <div className="relative overflow-hidden rounded-3xl border border-gray-700 bg-[#111111] p-6 sm:p-8 text-white shadow-[0_20px_60px_rgba(0,0,0,0.4)]">
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.06),transparent_55%)]" />
                    <div className="relative flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
                        <div className="flex items-center gap-5">
                            <div className="w-20 h-20 rounded-full border border-gray-700 bg-gray-900/80 flex items-center justify-center text-gray-400 shadow-[0_10px_30px_rgba(0,0,0,0.4)] overflow-hidden">
                                {playerProfile.photoURL ? (
                                    <img src={playerProfile.photoURL} alt={playerProfile.name} className="w-full h-full object-cover" />
                                ) : (
                                    <LucideUser className="w-12 h-12" />
                                )}
                            </div>
                            <div>
                                <h1 className="text-3xl font-extrabold text-white">{playerProfile?.name}</h1>
                                <p className="mt-1 text-sm text-gray-400">Perfil do jogador</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <button onClick={onEditProfile} className="rounded-lg bg-yellow-400 hover:bg-yellow-300 px-4 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95 flex items-center gap-2">
                                <LucideEdit size={16}/> Meu Perfil
                            </button>
                            <button onClick={handleOpenSettings} title="Configurações" className="rounded-full border border-gray-700 bg-gray-900/80 p-3 text-white hover:border-yellow-400 hover:text-yellow-400 transition-colors active:scale-95">
                                <LucideSettings className="w-5 h-5" />
                            </button>
                            <button onClick={onLogout} title="Sair do Aplicativo" className="rounded-full border border-gray-700 bg-gray-900/80 p-3 text-white hover:border-red-400 hover:text-red-400 transition-colors active:scale-95">
                                <LucideLogOut className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-gray-700 bg-[#111111] p-6 sm:p-8 text-white shadow-[0_20px_60px_rgba(0,0,0,0.4)]">
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.04),transparent_55%)]" />
                    <div className="relative space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <h2 className="text-2xl font-semibold text-white">Meus grupos</h2>
                            <button onClick={onGoToGroupGate} className="rounded-lg bg-yellow-400 hover:bg-yellow-300 px-4 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95 flex items-center gap-2">
                                <LucidePlusCircle className="w-4 h-4"/> Entrar/Criar Grupo
                            </button>
                        </div>
                        <div className="space-y-3">
                            {groups.length > 0 ? groups.map(group => (
                                <div key={group.id} className={`rounded-2xl border border-gray-700 bg-gray-900/70 p-4 sm:p-5 flex flex-col sm:flex-row justify-between items-center gap-4 transition shadow-[0_10px_30px_rgba(0,0,0,0.3)] ${group.id === activeGroupId ? 'ring-2 ring-yellow-400' : ''}`}>
                                    <div className="flex items-center gap-3 sm:gap-4 text-center sm:text-left">
                                        <div className="flex-shrink-0">
                                            {group.crestURL ? (
                                                <img
                                                    src={group.crestURL}
                                                    alt={`Escudo do grupo ${group.name}`}
                                                    className="h-12 w-12 rounded-xl border border-gray-700 bg-gray-900/90 object-cover"
                                                />
                                            ) : (
                                                <div className="h-12 w-12 rounded-xl border border-dashed border-gray-700 bg-gray-900/70 flex items-center justify-center text-gray-400">
                                                    <LucidePlusCircle className="h-5 w-5" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-col items-center sm:items-start">
                                            <p className="font-semibold text-lg text-white">{group.name}</p>
                                            <p className="text-sm text-gray-400">{group.members?.length || 0} membros</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        {group.id === activeGroupId && (
                                            <span className="rounded-lg border border-gray-700 bg-gray-900/80 px-3 py-2 text-xs font-semibold text-gray-200 flex items-center gap-2">
                                                <LucideCheckCircle className="w-4 h-4 text-yellow-400"/> Ativo
                                            </span>
                                        )}
                                        <button onClick={() => onEnterGroup(group.id)} className="rounded-lg border border-gray-700 bg-gray-900/80 px-4 py-2 text-sm font-semibold text-white hover:border-yellow-400 hover:text-yellow-400 transition-colors active:scale-95 flex items-center gap-2">
                                            Ver Grupo <LucideArrowRight className="w-4 h-4"/>
                                        </button>
                                        <button onClick={() => onLeaveGroup(group)} className="rounded-lg border border-gray-700 bg-gray-900/80 p-2 text-red-400 hover:border-red-400 transition-colors active:scale-95" title="Sair do Grupo">
                                            <LucideDoorOpen className="w-5 h-5"/>
                                        </button>
                                    </div>
                                </div>
                            )) : (
                                <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-900/40 p-8 text-center text-gray-400">
                                    <p>Voce ainda nao faz parte de nenhum grupo.</p>
                                    <button onClick={onGoToGroupGate} className="mt-4 rounded-lg bg-yellow-400 hover:bg-yellow-300 px-5 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95">
                                        Criar ou Entrar no seu primeiro grupo
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            </div>
            <UserSettingsPanel
            isOpen={isSettingsOpen}
            onClose={handleCloseSettings}
            onApply={setPreferences}
            preferences={preferences}
            />
        </>
    );
};

export default UserDashboard;
