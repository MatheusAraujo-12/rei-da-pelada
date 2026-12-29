const mock=vi.hoisted(()=>({user:{uid:'u1',email:'user@example.com',providerData:[{providerId:'password'}]},reauth:vi.fn(),update:vi.fn(),credential:vi.fn()}));
vi.mock('../firebase',()=>({auth:{get currentUser(){return mock.user;}},db:{}}));
vi.mock('firebase/auth',()=>({confirmPasswordReset:vi.fn(),createUserWithEmailAndPassword:vi.fn(),onAuthStateChanged:vi.fn(),sendPasswordResetEmail:vi.fn(),signInWithEmailAndPassword:vi.fn(),signOut:vi.fn(),verifyPasswordResetCode:vi.fn(),EmailAuthProvider:{credential:mock.credential},reauthenticateWithCredential:mock.reauth,updatePassword:mock.update}));
vi.mock('firebase/firestore',()=>({doc:vi.fn(),setDoc:vi.fn()}));
import {changeCurrentPassword} from './firebaseAuthRepository';
beforeEach(()=>{mock.user={uid:'u1',email:'user@example.com',providerData:[{providerId:'password'}]};mock.credential.mockReset().mockReturnValue('credential');mock.reauth.mockReset().mockResolvedValue({});mock.update.mockReset().mockResolvedValue({});});
test('reautentica com a senha atual antes de trocar a nova senha',async()=>{
  await changeCurrentPassword({currentPassword:'old',newPassword:'new'});
  expect(mock.credential).toHaveBeenCalledWith('user@example.com','old');
  expect(mock.reauth).toHaveBeenCalledWith(mock.user,'credential');
  expect(mock.update).toHaveBeenCalledWith(mock.user,'new');
  expect(mock.reauth.mock.invocationCallOrder[0]).toBeLessThan(mock.update.mock.invocationCallOrder[0]);
});
test('não altera senha após falha de reautenticação',async()=>{
  mock.reauth.mockRejectedValue({code:'auth/invalid-credential'});
  await expect(changeCurrentPassword({currentPassword:'old',newPassword:'new'})).rejects.toMatchObject({code:'auth/invalid-credential'});
  expect(mock.update).not.toHaveBeenCalled();
});
test('impede alteração em conta trocada durante reautenticação',async()=>{
  mock.reauth.mockImplementation(async()=>{mock.user={uid:'u2'};});
  await expect(changeCurrentPassword({currentPassword:'old',newPassword:'new'})).rejects.toMatchObject({code:'auth/no-current-user'});
  expect(mock.update).not.toHaveBeenCalled();
});
