import { configureStore } from '@reduxjs/toolkit';
import onboardingReducer from '@/store/slices/onboarding-slice';
import customerSessionReducer from '@/store/slices/customer-session-slice';
import adminSessionReducer from '@/store/slices/admin-session-slice';

export const store = configureStore({ reducer: { onboarding: onboardingReducer, customerSession: customerSessionReducer, adminSession: adminSessionReducer } });
