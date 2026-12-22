# Application structure

The app uses JavaScript and Expo Router. Screens and layouts live directly in `src/app`; reusable UI is in `src/components`.

```text
src/
  app/                     Screens, routes and layouts
    onboarding.jsx         Onboarding screen
    role-select.jsx        Customer login and administrator entry
    login.jsx              Customer login
    admin-login.jsx        Separate administrator password and MFA flow
    user/(tabs)/           COID/destinations, activity and profile screens
    admin/_layout.jsx      Protects all administrator routes
    admin/(tabs)/          Placeholder admin screens and tab layout
  components/              Shared UI and role tab navigator
  services/api/            Separate customer and administrator clients/auth/profile/COID APIs
  services/storage/        Onboarding and native secure storage adapters
  services/auth/           Separate in-memory customer and administrator sessions
  store/slices/            Onboarding and separate customer/admin session state
```

The `(tabs)` groups organize each role?s navigator without adding a URL segment. Add future role-specific screens outside the group when they should not appear as tabs. Keep reusable UI in `components`, shared logic in `hooks`, API/storage in `services`, and Redux state in `store`.

On launch, the app reads the non-sensitive onboarding flag from AsyncStorage and independently restores customer and administrator sessions. Customer access tokens stay in memory; the native customer refresh credential is stored in SecureStore. Administrator access tokens also stay in memory, while the administrator refresh credential uses its own `admin.refreshToken` SecureStore key. On web, administrator sessions are memory-only and are not restored after a page reload. Admin Redux state contains only the public administrator profile and authentication status; passwords, MFA data, and tokens are never stored there.

Administrator sign-in uses `/admin/auth/login`, followed by first-time MFA enrollment or an existing MFA challenge. First-time enrollment shows the one-time recovery codes in transient UI state only. Admin refresh rotates the refresh token and validates the new access token with `/admin/me`; sign-out calls `/admin/auth/logout` and clears the local admin credential. Access tokens last 15 minutes, refresh tokens last 30 days, and MFA challenge/enrollment tokens expire after 10 minutes. Supported administrator roles are `viewer`, `admin`, and `superadmin`. Do not add bootstrap or forgot-password flows unless the backend contract changes.

The `/admin` route tree is guarded by its parent layout, but client-side route guards do not secure data. Every future admin operation must use backend authorization and the separate admin API client/session.

`secureStorage` wraps Expo SecureStore for small sensitive values on iOS and Android; it rejects web calls. Design a separate web authentication/session strategy before using it there. Do not put credentials in Redux, AsyncStorage, source code, or public environment variables.

Set `EXPO_PUBLIC_API_URL` before using the Axios client. Expo public environment values are bundled into the app and must not contain secrets.

Admin destination editing is disabled unless `EXPO_PUBLIC_ADMIN_DESTINATION_EDIT_ENABLED=true`. Enable it only after the backend destination-version migration and coordinated rollout are complete; old or external writers can still overwrite a saved edit. Restart Expo after changing the value. The editor requires a version and provider-rules fingerprint, submits explicit PATCH operations, and reloads after conflicts or uncertain outcomes.

Use `customerRequest` from `src/services/api/customer-client.js` for protected customer API calls. It sends the current access token and shares one refresh on the backend's `401 unauthorized` response; public and admin requests must continue to use their own API paths. Login, refresh, and session-validation `/me` calls intentionally bypass this retry path.

The customer COID tab loads `/me/coid`, `/providers`, and `/me/destinations`. The backend treats `PUT /me/destinations` as a complete replacement: always send an item for every active provider, using an empty value to explicitly remove a destination. Never omit providers when saving.

COID change requests use `GET` and `POST /me/coid/change-requests`; the form submits `requestedCoid` and `reason`, and a pending request blocks another submission. Customers without a COID can submit placeholder claims through `POST /me/claims` with `coid`, `statement`, and an evidence reference, and view the latest claim history through `GET /me/claims`. The backend determines whether a target COID is a claimable placeholder; the app does not upload evidence files or provide a placeholder search.

The profile tab loads a private profile image from authenticated `GET /me/profile/image`, uploads through multipart `POST /me/profile/image`, and removes it with `PATCH /me/profile` using `removeImage: true`. Image selection is converted to JPEG, resized/recompressed to fit the backend's 2 MiB and 64-4096 pixel bounds, and its image-only privacy setting is disabled when the image is removed. The Expo image-picker plugin supplies the photo-library permission prompt.

Run `npm run lint` and `npx tsc --noEmit`. JavaScript semantic type checking is currently disabled.
