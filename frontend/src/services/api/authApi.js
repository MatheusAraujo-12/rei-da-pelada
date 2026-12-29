import {
    confirmResetPassword,
    changeCurrentPassword,
    getCurrentUser,
    getCurrentUserUid,
    logoutUser,
    registerUser,
    sendResetPasswordEmail,
    signInUser,
    subscribeToAuthState,
    verifyResetCode,
} from '../repositories/firebaseAuthRepository';

export const subscribeToAuth = subscribeToAuthState;
export const signIn = signInUser;
export const register = registerUser;
export const sendPasswordReset = sendResetPasswordEmail;
export const verifyPasswordResetLink = verifyResetCode;
export const confirmPasswordReset = confirmResetPassword;
export const logout = logoutUser;
export const getAuthenticatedUser = getCurrentUser;
export const getAuthenticatedUserUid = getCurrentUserUid;

export const changePassword = changeCurrentPassword;
