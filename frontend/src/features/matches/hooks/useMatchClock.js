import {useCallback, useEffect, useState} from 'react';

const remaining = (clock, now) => Math.max(0, clock.timeLeft - (
    clock.isPaused ? 0 : Math.max(0, Math.floor((now - clock.timeLeftUpdatedAt) / 1000))
));

export const useMatchClock = duration => {
    const [clock, setClock] = useState(() => ({timeLeft: duration, isPaused: true, timeLeftUpdatedAt: Date.now()}));
    const [now, setNow] = useState(() => Date.now());
    const refresh = useCallback(() => setNow(Date.now()), []);
    const timeLeft = remaining(clock, now);
    const isPaused = clock.isPaused || timeLeft === 0;
    useEffect(() => {
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('focus', refresh);
        const timer = !isPaused ? setInterval(refresh, 250) : null;
        return () => {
            document.removeEventListener('visibilitychange', refresh);
            window.removeEventListener('focus', refresh);
            if (timer) clearInterval(timer);
        };
    }, [isPaused, refresh]);
    const restoreClock = useCallback(state => {
        setClock({timeLeft: state.timeLeft, isPaused: state.isPaused, timeLeftUpdatedAt: state.timeLeftUpdatedAt});
        refresh();
    }, [refresh]);
    const toggle = () => {
        const stamp = Date.now();
        setClock(prev => {
            const left = remaining(prev, stamp);
            return {timeLeft: left, isPaused: left === 0 || !prev.isPaused, timeLeftUpdatedAt: stamp};
        });
        refresh();
    };
    const addMinute = () => {
        const stamp = Date.now();
        setClock(prev => ({timeLeft: remaining(prev, stamp) + 60, isPaused: false, timeLeftUpdatedAt: stamp}));
        refresh();
    };
    const setDuration = seconds => {
        setClock({timeLeft: Math.max(1, Number(seconds) || 1), isPaused: false, timeLeftUpdatedAt: Date.now()});
        refresh();
    };
    return {clock, timeLeft, isPaused, refresh, restoreClock, toggle, addMinute, setDuration};
};
