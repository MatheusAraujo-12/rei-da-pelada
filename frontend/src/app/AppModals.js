import React from 'react';

import ConfirmationModal from '../components/ConfirmationModal';
import EditMatchModal from '../features/history/EditMatchModal';
import PeerReviewModal from '../features/players/PeerReviewModal';
import PlayerModal from '../features/players/PlayerModal';

const AppModals = ({ state, actions, setters, t }) => (
    <>
        <PlayerModal
            isOpen={state.isPlayerModalOpen}
            onClose={() => setters.setIsPlayerModalOpen(false)}
            onSave={actions.handleSavePlayer}
            player={state.editingPlayer}
            isAdmin={state.isAdminOfActiveGroup}
            t={t}
        />
        <ConfirmationModal
            isOpen={!!state.playerToDelete}
            title={t('Confirmar Exclusão')}
            message={`${t('Tem certeza que deseja apagar o jogador')} ${state.playerToDelete?.name}?`}
            onConfirm={actions.confirmDeletePlayer}
            onClose={() => setters.setPlayerToDelete(null)}
            t={t}
        />
        <ConfirmationModal
            isOpen={!!state.matchToDelete}
            title={t('Confirmar Exclusão')}
            message={Array.isArray(state.matchToDelete)
                ? t('Tem certeza que deseja apagar estas partidas selecionadas?')
                : t('Tem certeza que deseja apagar esta partida?')}
            onConfirm={actions.confirmDeleteMatch}
            onClose={() => setters.setMatchToDelete(null)}
            t={t}
        />
        <ConfirmationModal
            isOpen={!!state.sessionToDelete}
            title={t('Confirmar Exclusão')}
            message={Array.isArray(state.sessionToDelete)
                ? t('Tem certeza que deseja apagar estas sessões selecionadas?')
                : t('Tem certeza que deseja apagar esta sessão?')}
            onConfirm={actions.confirmDeleteSession}
            onClose={() => setters.setSessionToDelete(null)}
            t={t}
        />
        <ConfirmationModal
            isOpen={!!state.groupToLeave}
            title={t('Sair do Grupo')}
            message={`${t('Tem certeza que deseja sair do grupo')} "${state.groupToLeave?.name}"?`}
            onConfirm={actions.handleLeaveGroup}
            onClose={() => setters.setGroupToLeave(null)}
            t={t}
        />
        <PeerReviewModal
            isOpen={!!state.peerReviewPlayer}
            player={state.peerReviewPlayer}
            onClose={() => setters.setPeerReviewPlayer(null)}
            onSave={actions.handleSavePeerReview}
            t={t}
        />
        <EditMatchModal
            isOpen={!!state.editingMatch}
            match={state.editingMatch}
            players={state.players}
            onClose={() => setters.setEditingMatch(null)}
            onSave={actions.handleUpdateMatch}
            t={t}
        />
    </>
);

export default AppModals;
