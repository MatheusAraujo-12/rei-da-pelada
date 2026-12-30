import {useCallback,useEffect,useLayoutEffect,useState} from 'react';

export const getRemainingSeconds = (clock,now=Date.now())=>Math.max(0,clock.timeLeft-(
    clock.isPaused?0:Math.max(0,Math.floor((now-clock.timeLeftUpdatedAt)/1000))
));
const initialClock=duration=>({timeLeft:Math.max(1,Math.floor(Number(duration)||1)),isPaused:true,timeLeftUpdatedAt:Date.now()});

export const useMatchClock=(duration,visible=true)=>{
    const [clock,setClock]=useState(()=>initialClock(duration));
    const [now,setNow]=useState(Date.now);
    const [pageVisible,setPageVisible]=useState(()=>document.visibilityState!=='hidden');
    const refresh=useCallback(()=>setNow(Date.now()),[]);
    // Resume before painting when returning from a different app screen.
    useLayoutEffect(()=>{if(visible)refresh();},[visible,refresh]);
    const timeLeft=getRemainingSeconds(clock,now);
    const isPaused=clock.isPaused||timeLeft===0;
    useEffect(()=>{
        const visibility=()=>{setPageVisible(document.visibilityState!=='hidden');refresh();};
        document.addEventListener('visibilitychange',visibility);
        window.addEventListener('focus',refresh);
        window.addEventListener('pageshow',refresh);
        return ()=>{
            document.removeEventListener('visibilitychange',visibility);
            window.removeEventListener('focus',refresh);
            window.removeEventListener('pageshow',refresh);
        };
    },[refresh]);
    // Only repaint when the clock can be seen. The saved wall-clock anchor,
    // rather than interval executions, is the source of truth.
    useEffect(()=>{
        if(!visible||!pageVisible||isPaused)return;
        const id=setInterval(()=>setNow(previous=>{
            const stamp=Date.now();
            return getRemainingSeconds(clock, previous)===getRemainingSeconds(clock, stamp)?previous:stamp;
        }),250);
        return ()=>clearInterval(id);
    },[visible,pageVisible,isPaused,clock]);

    const restoreClock=useCallback(state=>{
        if(!Number.isFinite(state?.timeLeft)||!Number.isFinite(state?.timeLeftUpdatedAt))return;
        setClock({timeLeft:Math.max(0,state.timeLeft),isPaused:Boolean(state.isPaused),timeLeftUpdatedAt:state.timeLeftUpdatedAt});
        refresh();
    },[refresh]);
    const toggle=()=>{
        const stamp=Date.now();
        setClock(prev=>{
            const left=getRemainingSeconds(prev,stamp);
            return {timeLeft:left,isPaused:left===0||!prev.isPaused,timeLeftUpdatedAt:stamp};
        });
        refresh();
    };
    const addMinute=()=>{
        const stamp=Date.now();
        setClock(prev=>{
            const left=getRemainingSeconds(prev,stamp);
            return {timeLeft:left+60,isPaused:prev.isPaused||left===0,timeLeftUpdatedAt:stamp};
        });
        refresh();
    };
    const setDuration=seconds=>{
        if(!Number.isFinite(Number(seconds))||Number(seconds)<=0)return;
        const stamp=Date.now();
        setClock(prev=>({timeLeft:Math.max(1,Math.floor(Number(seconds))),isPaused:prev.isPaused||getRemainingSeconds(prev,stamp)===0,timeLeftUpdatedAt:stamp}));
        refresh();
    };
    return {clock,timeLeft,isPaused,refresh,restoreClock,toggle,addMinute,setDuration};
};
