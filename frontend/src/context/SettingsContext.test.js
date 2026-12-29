import {normalizePreferences} from './SettingsContext';
test('migra preferências legadas sem conservar temas ou traduções incompletos',()=>{
  expect(normalizePreferences({theme:'aurora',language:'en-US'})).toEqual({theme:'champions',language:'pt-BR'});
  expect(normalizePreferences(null)).toEqual({theme:'champions',language:'pt-BR'});
});
