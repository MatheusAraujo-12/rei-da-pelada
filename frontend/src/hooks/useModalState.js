import { useCallback, useState } from 'react';

export const useModalState = () => {
    const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false);
    const [editingPlayer, setEditingPlayer] = useState(null);
    const [playerToDelete, setPlayerToDelete] = useState(null);
    const [peerReviewPlayer, setPeerReviewPlayer] = useState(null);
    const [matchToDelete, setMatchToDelete] = useState(null);
    const [sessionToDelete, setSessionToDelete] = useState(null);
    const [editingMatch, setEditingMatch] = useState(null);
    const [viewingSession, setViewingSession] = useState(null);
    const [groupToLeave, setGroupToLeave] = useState(null);

    const resetModals = useCallback(() => { setIsPlayerModalOpen(false); setEditingPlayer(null); setPlayerToDelete(null); setPeerReviewPlayer(null); setMatchToDelete(null); setSessionToDelete(null); setEditingMatch(null); setViewingSession(null); setGroupToLeave(null); }, []);

    return {
        resetModals,
        state: {
            isPlayerModalOpen,
            editingPlayer,
            playerToDelete,
            peerReviewPlayer,
            matchToDelete,
            sessionToDelete,
            editingMatch,
            viewingSession,
            groupToLeave,
        },
        setters: {
            setIsPlayerModalOpen,
            setEditingPlayer,
            setPlayerToDelete,
            setPeerReviewPlayer,
            setMatchToDelete,
            setSessionToDelete,
            setEditingMatch,
            setViewingSession,
            setGroupToLeave,
        },
    };
};

