# Access portal & Hadith reader — verification report

Verified locally on 2026-12-06 against the development server.

## Completed and tested

- `/access` is a responsive RTL/LTR interface with Google, phone OTP, passkey and biometric entry, explicit loading/error/success states, and a real signed-in header/logout flow.
- Google authorization-code redirect and state-cookie validation are tested. The callback test rejects an unverified Google email before creating or linking an account.
- Phone OTP is tested end-to-end through the development adapter: issue, cooldown, wrong-code rejection, verification, httpOnly session and reload. Production without an SMS provider returns 503.
- Passkeys use discoverable resident credentials. A CDP virtual platform authenticator proved registration, passwordless login and biometric verification with user verification required.
- The browser ceremony is recorded once in `yra-portal-seen-v1`; forced `?ceremony=1` / `?door=1` previews remain available. Revisit, reload and wing navigation do not replay it.
- The Hadith collection opens as a dedicated reader. Font size changes the rendered matn, next/previous navigation opens governed records, notes are editable and persist locally, and the mobile record index opens and closes correctly.
- `npm run check`, `npm run lint`, and `npm run build` passed.
- `npm run test:p0`: **973/973 passed**, 130 suites.
- `npm run smoke:access`: **23/23 passed**. Evidence: `artifacts/access-portal/`.
- `npm run smoke:hadith-reader`: **8/8 passed**. Evidence: `artifacts/hadith-reader/`.

## Honest boundaries / blocked

- The Google callback was exercised with a controlled provider response, not a live consumer account consent. The configured desktop client's production redirect registration still needs a real-host deployment check.
- Phone SMS was tested with the development adapter only. Real Twilio delivery needs provider credentials and a real handset.
- Passkeys were tested with a virtual platform authenticator, not physical Android/iOS biometric hardware.
- No real Android handset or physical tablet was available; tablet and mobile evidence uses Chromium viewport emulation.
- The Hadith reader currently exposes the governed development samples only. It is not presented as a complete production corpus.
- Git hosting and CI remain unverified until the commit is pushed and the remote workflow finishes.

## Reproduce

```sh
npm run check
npm run lint
npm run test:p0
npm run build
npm run smoke:access
npm run smoke:hadith-reader
```

The browser smoke scripts expect the app at `http://localhost:3000`; pass a base URL as the first argument to the Hadith smoke script or set `YRA_BASE`.
