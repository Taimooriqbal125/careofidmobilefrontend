import { create } from 'axios';

// Set EXPO_PUBLIC_API_URL for the environment before making API requests.
export const apiClient = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15000,
});

