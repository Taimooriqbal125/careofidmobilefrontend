import { createSlice } from '@reduxjs/toolkit';

// Onboarding completion is hydrated from AsyncStorage on app entry.
const onboardingSlice = createSlice({
  name: 'onboarding',
  initialState: { completed: false },
  reducers: {
    setOnboardingCompleted(state, action) {
      state.completed = action.payload;
    },
  },
});

export const { setOnboardingCompleted } = onboardingSlice.actions;
export default onboardingSlice.reducer;
