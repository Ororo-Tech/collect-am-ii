# Auth0 setup for Sequai

Sequai uses Auth0 for sign-in only. The login screens are the app's own: the
server asks Auth0 to email a 6-digit code (passwordless), or sends the user to
Google through Auth0. Afterwards the app sets its own signed session cookie and
matches the person to their account **by verified email**, so a new Auth0
tenant never loses anyone's data: people just sign in again.

What the app calls (`app/features/user-authentication/auth0.server.ts`):

| Call | Needs |
| --- | --- |
| `POST /passwordless/start` (realm `email`) | Passwordless Email connection named `email`, enabled for the app |
| `POST /oauth/token` with the passwordless OTP grant | Grant type "Passwordless OTP" on the app |
| `GET /authorize?connection=google-oauth2` | Google connection named `google-oauth2`, enabled for the app, and `${APP_URL}/auth/callback` in Allowed Callback URLs |
| `POST /oauth/token` with `client_credentials`, then `/api/v2/users-by-email` and `DELETE /api/v2/users/{id}` | Grant type "Client Credentials", and the app authorized on the Management API with `read:users` + `delete:users` (used when someone deletes their account) |

The client secret is sent in the request body, so the app's **Token Endpoint
Authentication Method must be `Post`**.

The dashboard moves things around now and then. If a label below doesn't match,
search the dashboard for the setting's name.

## Before you start

- A verified sender: in [Resend](https://resend.com) add the domain `sequai.app`
  and add the DNS records it shows you (Cloudflare → DNS) until it says
  **Verified**. The same sender is `EMAIL_FROM` for the app's own emails.
- A Google account for the Google Cloud project (step 5).
- The URL the app will run at. Production: `https://sequai.app`.

## 1. Create the tenant

1. Sign up at [auth0.com](https://auth0.com) with your Sequai address.
2. Pick the **tenant domain** (this becomes `AUTH0_DOMAIN`, for example
   `sequai.eu.auth0.com`) and the **region**. Choose the region closest to your
   server and users: it can't be changed later.
3. Set the environment tag to **Production** (Settings → General) once the
   tenant exists.
4. Settings → General: set **Friendly Name** `Sequai`, a **Logo URL**
   (`https://sequai.app/sequai-icon.svg` works if your browser shows it; a PNG
   is safer) and a **Support Email**.

## 2. Create the application

1. Applications → Applications → **Create Application**.
2. Name `Sequai`, type **Regular Web Applications**, Create.
3. **Settings** tab. Copy these three; they become your env vars:
   - Domain → `AUTH0_DOMAIN` (without `https://`)
   - Client ID → `AUTH0_CLIENT_ID`
   - Client Secret → `AUTH0_CLIENT_SECRET`
4. Under **Application URIs**:
   - **Allowed Callback URLs:** `https://sequai.app/auth/callback`
     (add `http://localhost:3001/auth/callback` too if you want to try real
     Auth0 locally; the app's mock mode doesn't need it).
   - Leave Allowed Logout URLs, Allowed Web Origins and Application Login URI
     empty. The app doesn't use Auth0's logout or browser sign-in.
5. Scroll to **Advanced Settings**:
   - **Grant Types** tab: tick **Authorization Code**, **Passwordless OTP** and
     **Client Credentials**. Save.
   - **OAuth** tab: leave the signature algorithm on **RS256**.
6. Back on the **Credentials** section of the Settings tab (or the Credentials
   tab): **Authentication Method** must be **Client Secret (Post)**.
7. Save Changes.

## 3. Passwordless email (the sign-in code)

1. Authentication → **Passwordless** → **Email**, switch it on.
2. **Settings** on that page:
   - **OTP Length:** 6. Expiry: the default (5 minutes) is fine.
   - **Disable Sign Ups:** leave it **off**, otherwise new people can't register.
   - **From:** `Sequai <emmanuel@sequai.app>` (an address on the domain you
     verified in Resend).
   - **Subject:** `Your Sequai sign-in code`
   - **Syntax:** Liquid.
   - **Message:** paste the whole of
     [passwordless-email.liquid](./passwordless-email.liquid). The code is
     `{{ code }}` on current tenants; the template falls back to
     `{{ password }}` (the older name) if that's empty. If the code still comes
     out blank, check Syntax is Liquid, or compare with the example Auth0
     pre-fills and use its variable name.
     The logo loads from `https://sequai.app/sequai-logo-email.png`, so it only
     shows once the site is live.
3. **Applications** tab: switch the **Sequai** application on.
4. Don't rename the connection: the app looks for one called `email`.
5. The connection's **Try** tab stays greyed out ("enable Identifier First and
   assign an application"). That button only tests Auth0's hosted login page,
   which Sequai doesn't use, so ignore it. Test with **Send test email** (step
   4 below) and the real login page instead.

## 4. Send the emails through Resend

Without this, Auth0 uses a tiny built-in sender meant for testing, and codes
won't arrive reliably.

1. Branding → **Email Provider** → **Use my own email provider** → **SMTP**.
2. Fill in:
   - **From:** `emmanuel@sequai.app` (same address as step 3)
   - **Host:** `smtp.resend.com`, **Port:** `465`
   - **Username:** `resend`
   - **Password:** your Resend API key
3. Save, then use **Send test email**. It should arrive at the address you
   signed up with.

## 5. Google sign-in

1. In [Google Cloud console](https://console.cloud.google.com) create (or pick)
   a project named Sequai.
2. **APIs & Services → OAuth consent screen**: user type **External**, app name
   `Sequai`, support email, **Authorized domain** `sequai.app`, developer
   contact. Scopes: `openid`, `email`, `profile`. Then **Publish app**,
   otherwise only listed test users can sign in.
3. **Credentials → Create credentials → OAuth client ID → Web application**.
   Add this **Authorized redirect URI** (your tenant domain from step 2):
   `https://<AUTH0_DOMAIN>/login/callback`. Create, then copy the client ID
   and secret.
4. In Auth0: Authentication → **Social** → **Create Connection** → **Google /
   Gmail**. Keep the name **`google-oauth2`** (the app uses that exact name).
   Paste the client ID and secret, tick **Basic Profile** and **Email Address**
   attributes, and Create.
5. Open the connection's **Applications** tab and switch **Sequai** on.

Skip step 3 and Auth0 falls back to its shared development keys. That works for
a quick test, but the Google screen shows Auth0's name and it isn't meant for
production.

## 6. Let the app delete Auth0 users

When someone deletes their account, the app also removes their Auth0 identities.

1. Applications → **APIs** → **Auth0 Management API** → **Machine to Machine
   Applications** tab.
2. Switch **Sequai** on, expand it, tick **`read:users`** and **`delete:users`**,
   then **Update**.

## 7. Put the keys on the server

On the VPS, in `/srv/collect-am/.env` (the folder keeps its old name):

```bash
APP_URL=https://sequai.app          # no trailing slash
AUTH0_DOMAIN=sequai.eu.auth0.com    # your tenant domain, no https://
AUTH0_CLIENT_ID=...
AUTH0_CLIENT_SECRET=...
EMAIL_FROM="Sequai <emmanuel@sequai.app>"
```

Then recreate the app so it reads them:

```bash
cd /srv/collect-am && docker compose up -d --force-recreate app
docker compose logs --tail=30 app
```

Changing `APP_URL` also changes the links in new emails and share links. Links
already sent keep their old address.

## 8. Test it

1. Open `https://sequai.app/login`, enter an email, and check the code arrives
   (look in spam the first time).
2. Enter the code: you should land in the app.
3. Sign out, then try **Continue with Google**.
4. Optional: make a throwaway account and delete it from the account settings;
   its user should disappear from Auth0 → User Management → Users.

## If something fails

| What you see | Likely cause |
| --- | --- |
| "Callback URL mismatch" after Google | `https://sequai.app/auth/callback` isn't in Allowed Callback URLs, or `APP_URL` doesn't match it exactly |
| Code never arrives | Email Provider not set up or Resend domain not verified; check Resend's logs and Auth0 → Monitoring → Logs |
| Entering the code fails with "grant type not allowed" | **Passwordless OTP** isn't ticked in the app's Grant Types |
| `/passwordless/start` fails with `unauthorized_client` or `invalid_client` | Passwordless Email isn't enabled for the app, the secret is wrong, or the auth method isn't **Post** |
| 429 "too many requests" | Auth0 rate-limits codes per address; wait a minute |
| Google says `redirect_uri_mismatch` | The Google client's redirect URI isn't exactly `https://<AUTH0_DOMAIN>/login/callback` |
| Google says the app isn't verified or blocks access | Consent screen still in "Testing", publish it |
| Account deletion works but the Auth0 user remains | Step 6 scopes missing (it only logs the failure) |

Auth0's own **Monitoring → Logs** shows the exact reason for any failed call.

## Optional later

A custom domain such as `login.sequai.app` makes the Google screen and emails
show your name instead of the tenant domain. If you add one, use it as
`AUTH0_DOMAIN` and in Google's redirect URI. It may need a paid plan.
