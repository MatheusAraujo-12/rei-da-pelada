import {normalizePreferences} from './SettingsContext';
test('mantém temas e idiomas suportados com fallback seguro',()=>{
  expect(normalizePreferences({theme:'aurora',language:'en-US'})).toEqual({theme:'aurora',language:'en-US'});
  expect(normalizePreferences({theme:'classic-dark',language:'es-ES'})).toEqual({theme:'classic-dark',language:'es-ES'});
  expect(normalizePreferences({theme:'invalid',language:'invalid'})).toEqual({theme:'champions',language:'pt-BR'});
  expect(normalizePreferences(null)).toEqual({theme:'champions',language:'pt-BR'});
});
