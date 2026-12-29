import {
    confirmPasswordReset,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updatePassword,
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    verifyPasswordResetCode,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

import { auth, db } from '../firebase';

export const subscribeToAuthState = (callback) => onAuthStateChanged(auth, callback);

export const signInUser = (email, password) => signInWithEmailAndPassword(auth, email, password);

export const registerUser = async ({ email, password }) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const { user } = userCredential;

    await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        groupIds: [],
    }, { merge: true });

    return userCredential;
};

export const sendResetPasswordEmail = (email) => sendPasswordResetEmail(auth, email);

export const verifyResetCode = (oobCode) => verifyPasswordResetCode(auth, oobCode);

export const confirmResetPassword = (oobCode, password) => confirmPasswordReset(auth, oobCode, password);

export const logoutUser = () => signOut(auth);

export const getCurrentUser = () => auth.currentUser;

export const getCurrentUserUid = () => auth.currentUser?.uid || null;

export const changeCurrentPassword=async({currentPassword,newPassword})=>{
    const user=auth.currentUser;
    if(!user?.email)throw Object.assign(new Error('Sessão indisponível.'),{code:'auth/no-current-user'});
    if(!user.providerData.some(provider=>provider.providerId==='password'))throw Object.assign(new Error('Conta sem senha de e-mail.'),{code:'auth/password-provider-unavailable'});
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,currentPassword));
    if(auth.currentUser?.uid!==user.uid)throw Object.assign(new Error('Sessão alterada.'),{code:'auth/no-current-user'});
    await updatePassword(user,newPassword);
};
