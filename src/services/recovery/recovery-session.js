// Kept in memory only for the active password-recovery flow.
let resetToken = null;

export function getRecoveryToken() {
  return resetToken;
}

export function setRecoveryToken(token) {
  resetToken = typeof token === 'string' && token ? token : null;
}

export function clearRecoveryToken() {
  resetToken = null;
}
