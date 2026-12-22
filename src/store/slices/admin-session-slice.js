import { createSlice } from '@reduxjs/toolkit';

const adminSessionSlice = createSlice({
  name: 'adminSession',
  initialState: { authenticated: false, status: 'restoring', admin: null },
  reducers: {
    adminRestoring(state) { state.authenticated = false; state.status = 'restoring'; state.admin = null; },
    adminRestoreFailed(state) { state.authenticated = false; state.status = 'error'; state.admin = null; },
    adminSignedIn(state, action) { state.authenticated = true; state.status = 'authenticated'; state.admin = action.payload; },
    adminSignedOut(state) { state.authenticated = false; state.status = 'signedOut'; state.admin = null; },
  },
});

export const { adminRestoring, adminRestoreFailed, adminSignedIn, adminSignedOut } = adminSessionSlice.actions;
export default adminSessionSlice.reducer;
