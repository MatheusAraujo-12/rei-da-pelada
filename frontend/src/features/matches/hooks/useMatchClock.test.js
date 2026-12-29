import {renderHook, act} from '@testing-library/react';
import * as Module from './useMatchClock';
test('cronometro usa o horario real na volta do background, pausa e nao encerra partida sozinho', () => {
  expect(typeof Module.useMatchClock).toBe('function');
  vi.useFakeTimers();
  try {
    vi.setSystemTime(10000);
    const {result} = renderHook(()=>Module.useMatchClock(60));
    act(()=>result.current.toggle());
    vi.setSystemTime(30000);
    act(()=>document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.timeLeft).toBe(40);
    act(()=>result.current.toggle());
    vi.setSystemTime(50000);
    act(()=>document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.timeLeft).toBe(40);
    act(()=>result.current.toggle());
    vi.setSystemTime(95000);
    act(()=>document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.timeLeft).toBe(0);
    expect(result.current.isPaused).toBe(true);
  } finally {vi.useRealTimers();}
});
test('ajustar tempo ou adicionar minuto enquanto pausado não retoma automaticamente',()=>{
 vi.useFakeTimers();
 try {
 vi.setSystemTime(10000);
 const {result}=renderHook(()=>Module.useMatchClock(60));
 act(()=>result.current.addMinute());expect(result.current.timeLeft).toBe(120);expect(result.current.isPaused).toBe(true);
 act(()=>result.current.setDuration(45));expect(result.current.isPaused).toBe(true);
 vi.setSystemTime(60000);act(()=>window.dispatchEvent(new Event('pageshow')));expect(result.current.timeLeft).toBe(45);
 }finally{vi.useRealTimers();}
});
