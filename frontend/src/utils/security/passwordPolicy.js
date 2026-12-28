const PASSWORD_POLICY = {
  minLength: 8,
  hasLowercase: /[a-z]/,
  hasUppercase: /[A-Z]/,
  hasNumber: /\d/,
};

export const validatePasswordStrength = (password = '') => {
  if (password.length < PASSWORD_POLICY.minLength) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }
  if (!PASSWORD_POLICY.hasLowercase.test(password)) {
    return 'A senha deve conter pelo menos uma letra minuscula.';
  }
  if (!PASSWORD_POLICY.hasUppercase.test(password)) {
    return 'A senha deve conter pelo menos uma letra maiuscula.';
  }
  if (!PASSWORD_POLICY.hasNumber.test(password)) {
    return 'A senha deve conter pelo menos um numero.';
  }
  return null;
};
