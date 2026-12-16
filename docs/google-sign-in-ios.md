# Google Sign-In setup (iOS)

Status: code and config plugin are wired. Two console values are still missing; the current
`GoogleService-Info.plist` has no `CLIENT_ID` or `REVERSED_CLIENT_ID`.

## 1. Enable the provider

Firebase console → **Authentication** → **Sign-in method** → **Google** → Enable → pick a
support email → Save.

## 2. Add the iOS OAuth client to the plist

Firebase console → **Project settings** → **Your apps** → iOS app `com.dute.app` → download
`GoogleService-Info.plist`.

Open it and confirm these keys exist:

- `CLIENT_ID`
- `REVERSED_CLIENT_ID`

If they are missing, the Google provider is not enabled yet (step 1) or the OAuth client was
never created. Enable the provider, then download again.

Replace `GoogleService-Info.plist` at the repository root with the new file.

The google-signin config plugin reads `REVERSED_CLIENT_ID` from that plist and adds it to
`CFBundleURLSchemes`, so the callback URL works without editing `app.json`.

## 3. Add the Web client ID

Firebase console → **Authentication** → **Google** → **Web SDK configuration** → copy the
**Web client ID** (`...apps.googleusercontent.com`).

Add it locally:

```
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>
```

Push it to EAS for every build environment:

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <web-client-id> \
  --visibility plaintext --environment development --environment preview --environment production --force --non-interactive
```

`GoogleSignin.configure({ webClientId })` uses it, and Firebase accepts the returned ID token.

## 4. Rebuild the development client

Config plugins run at prebuild, so the URL scheme exists only in a new build:

```bash
npx eas-cli@latest build --profile development --platform ios
```

The old development build cannot complete Google sign-in.

## 5. Test

1. Open the app, tap **Continue with Google**.
2. Pick an account; the Google sheet closes.
3. `onAuthStateChanged` fires and the app shows onboarding (no profile yet) or the calendar.

Common errors:

- `auth/operation-not-allowed` → step 1 not saved.
- `Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` → step 3 not set in the build environment.
- `Your app is missing support for the following URL schemes` → plist had no
  `REVERSED_CLIENT_ID` during prebuild; redo step 2 and rebuild.

Email-link sign-in stays web-only until native deep-link handling is added.
