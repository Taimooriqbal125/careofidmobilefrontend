import { createSlice } from '@reduxjs/toolkit';

const customerSessionSlice = createSlice({
  name: 'customerSession',
  initialState: { authenticated: false, status: 'restoring', passwordChanged: false },
  reducers: {
    customerRestoring(state) { state.authenticated = false; state.status = 'restoring'; },
    customerRestoreFailed(state) { state.authenticated = false; state.status = 'error'; },
    customerSignedIn(state) { state.authenticated = true; state.status = 'authenticated'; state.passwordChanged = false; },
    customerSignedOut(state) { state.authenticated = false; state.status = 'signedOut'; },
    customerPasswordChanged(state) { state.passwordChanged = true; },
    clearPasswordChangedNotice(state) { state.passwordChanged = false; },
  },
});

export const { customerRestoring, customerRestoreFailed, customerSignedIn, customerSignedOut, customerPasswordChanged, clearPasswordChangedNotice } = customerSessionSlice.actions;
export default customerSessionSlice.reducer;
