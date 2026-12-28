import {renderHook, act} from '@testing-library/react';
import {useAuthState} from './useAuthState';
const auth = vi.hoisted(() => ({callback: null, navigate: vi.fn()}));
vi.mock('../services/api/authApi', () => ({subscribeToAuth: callback => {auth.callback = callback; return () => {};}}));
vi.mock('react-router-dom', () => ({useNavigate: () => auth.navigate}));
test('auth refresh do mesmo usuario nao abandona partida', () => {
  const setCurrentView = vi.fn();
  renderHook(() => useAuthState({setCurrentView}));
  act(() => auth.callback({uid: 'u1'}));
  setCurrentView.mockClear();
  act(() => auth.callback({uid: 'u1'}));
  expect(setCurrentView).not.toHaveBeenCalled();
});
