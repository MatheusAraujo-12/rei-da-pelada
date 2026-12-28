import { useEffect, useRef, useState } from 'react';
import * as authApi from '../services/api/authApi';

// Only the auth observer resolves initial authentication. Profile/group listeners
// must not unlock this gate and a token refresh must not reset navigation.
export const useAuthState = ({ setCurrentView }) => {
    const [user, setUser] = useState(null);
    const [authReady, setAuthReady] = useState(false);
    const knownUidRef = useRef(undefined);
    useEffect(() => {
        let active = true;
        const unsubscribe = authApi.subscribeToAuth(nextUser => {
            if (!active) return;
            const uid = nextUser?.uid || null;
            if (knownUidRef.current !== uid) {
                knownUidRef.current = uid;
                setCurrentView(null);
            }
            setUser(previous => previous?.uid === nextUser?.uid ? previous : nextUser);
            setAuthReady(true);
        });
        return () => { active = false; unsubscribe(); };
    }, [setCurrentView]);
    return { user, setUser, authReady };
};
