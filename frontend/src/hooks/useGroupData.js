import { useCallback, useEffect, useRef, useState } from 'react';

import * as groupApi from '../services/api/groupApi';
import { getCachedGlobalPlayer, subscribeToGlobalPlayer } from '../utils/playerRealtimeStore';

export const useGroupData = ({ user, activeGroupId }) => {
    const scope = user?.uid && activeGroupId ? `${user.uid}:${activeGroupId}` : null;
    const [players, setPlayers] = useState([]);
    const [playersScope, setPlayersScope] = useState(null);
    const [activeGroup,setActiveGroup]=useState(null);
    const [groupScope, setGroupScope] = useState(null);
    const [isAdminOfActiveGroup, setIsAdminOfActiveGroup] = useState(false);
    const globalPlayerSubsRef = useRef(new Map());

    const clearGlobalPlayerSubscriptions = useCallback(() => {
        globalPlayerSubsRef.current.forEach((unsubscribe) => {
            try {
                unsubscribe();
            } catch (error) {
                console.error('Falha ao cancelar assinatura global:', error);
            }
        });
        globalPlayerSubsRef.current.clear();
    }, []);

    const syncGlobalPlayerSubscriptions = useCallback((playerList) => {
        const currentMap = globalPlayerSubsRef.current;
        const activeIds = new Set((playerList || []).map((pl) => pl?.id).filter(Boolean));

        Array.from(currentMap.entries()).forEach(([playerId, unsubscribe]) => {
            if (!activeIds.has(playerId)) {
                try {
                    unsubscribe();
                } catch (error) {
                    console.error('Falha ao cancelar assinatura global:', error);
                }
                currentMap.delete(playerId);
            }
        });

        (playerList || []).forEach((player) => {
            if (!player?.id || currentMap.has(player.id)) return;
            const unsubscribePlayer = subscribeToGlobalPlayer({
                playerId: player.id,
                onChange: (globalData) => {
                    if (!globalData) return;
                    setPlayers((current) => current.map((p) => (
                        p.id === player.id ? { ...globalData, ...p } : p
                    )));
                },
            });
            currentMap.set(player.id, unsubscribePlayer);
        });
    }, []);

    useEffect(() => {
        if (!user || !activeGroupId) {
            clearGlobalPlayerSubscriptions();
            setPlayers([]);
            setIsAdminOfActiveGroup(false);
            return;
        }

        let active = true;
        const unsubscribeGroup = groupApi.subscribeToGroup(activeGroupId, (groupData) => {
            if (!active) return;
            setGroupScope(scope);
            setActiveGroup(groupData);
            if (!groupData) {
                setIsAdminOfActiveGroup(false);
                return;
            }
            const isOwner = groupData.createdBy === user.uid;
            const isListedAdmin = (groupData.members||[]).includes(user.uid) && Array.isArray(groupData.admins) && groupData.admins.includes(user.uid);
            setIsAdminOfActiveGroup(isOwner || isListedAdmin);
        });

        const unsubscribePlayers = groupApi.subscribeToGroupPlayers(
            activeGroupId,
            (groupPlayers) => {
                if (!active) return;
                setPlayersScope(scope);
                syncGlobalPlayerSubscriptions(groupPlayers);
                const mergedPlayers = groupPlayers.map((player) => {
                    const globalSnapshot = getCachedGlobalPlayer(player.id);
                    if (!globalSnapshot) return player;
                    const merged = { ...globalSnapshot, ...player };
                    if (player.adminOverall !== undefined) merged.adminOverall = player.adminOverall;
                    return merged;
                });
                setPlayers(mergedPlayers);
            },
            (error) => {
                console.error('Falha ao carregar jogadores do grupo:', error);
            },
        );

        return () => {
            active = false;
            unsubscribeGroup();
            unsubscribePlayers();
            clearGlobalPlayerSubscriptions();
        };
    }, [activeGroupId, clearGlobalPlayerSubscriptions, syncGlobalPlayerSubscriptions, user, scope]);

    return { activeGroup:groupScope===scope?activeGroup:null, players: playersScope === scope ? players : [], setPlayers, isAdminOfActiveGroup: groupScope === scope ? isAdminOfActiveGroup : false, setIsAdminOfActiveGroup, groupReady: Boolean(scope && groupScope === scope) };
};

