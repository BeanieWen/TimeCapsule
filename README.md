# TimeCapsule

TimeCapsule is a responsive web app and installable Progressive Web App for
recording short vlogs, saving photos and videos, sharing media with groups, and
managing personal and shared calendars.

The frontend is deployed as a static site, normally with GitHub Pages. The
FastAPI backend handles video processing, profiles, groups, shared media, and
persistent storage. Firebase Authentication handles email/password and Google
sign-in.

## Project structure

| Directory or file | Purpose |
| --- | --- |
| `src/` | Frontend screens, components, camera, authentication, and storage logic |
| `backend/` | FastAPI API, video processing, SQLite persistence, and backend tests |
| `public/` | PWA manifest, icons, and service worker |
| `.github/workflows/deploy-pages.yml` | GitHub Pages deployment workflow |
| `Dockerfile` | Container configuration for Render or another Docker host |

## Requirements

For frontend development and GitHub Pages deployment:

- Node.js 22 or newer
- npm

For local backend development:

- Python 3.12 or newer
- FFmpeg and FFprobe

On macOS, FFmpeg can be installed with:

```sh
brew install ffmpeg
```

Install project dependencies from the project directory:

```sh
npm ci
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
```

## Configure the frontend

Copy the example environment file:

```sh
cp .env.example .env.local
```

Set the backend URL in `.env.local`:

```env
EXPO_PUBLIC_API_URL=https://your-backend-url.onrender.com
```

For a local backend, use the computer’s LAN address—not `localhost`—so other
devices can connect:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.100:8000
```

The `EXPO_PUBLIC_` name is retained for compatibility with the frontend build
configuration. It is a public client setting, not a secret. Never put private
keys, service-account credentials, or passwords in this variable.

## Run the backend locally

Start the API from the project directory:

```sh
backend/.venv/bin/python -m uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000
```

Verify it is running at:

```text
http://localhost:8000/health
```

The response should be:

```json
{"status":"ok"}
```

When testing from a phone or installed PWA, open the health URL using the
computer’s LAN address. The device and computer must be on the same network,
and the computer’s firewall must allow inbound connections on port 8000.

The local backend stores data here:

- `backend/data/demo.sqlite3` — profiles, groups, and media records
- `backend/data/media/` — uploaded videos and profile images

Back up `backend/data/` if the local data needs to be preserved.

## Deploy the backend to Render

GitHub Pages cannot run FastAPI. For groups, shared media, video processing,
and persistent online data, deploy the backend separately.

1. Create a new **Web Service** on [Render](https://render.com/).
2. Connect the GitHub repository containing TimeCapsule.
3. Choose **Docker** as the runtime. The repository’s `Dockerfile` installs
   Python dependencies and FFmpeg.
4. Use the default Docker build settings and deploy the service.
5. Copy the generated HTTPS URL, for example:

   ```text
   https://timecapsule-api.onrender.com
   ```

6. Add these Render environment variables:

   ```env
   CORS_ORIGINS=https://YOUR-GITHUB-USERNAME.github.io
   TIMECAPSULE_DATA_DIR=/var/data
   ```

   If the repository is hosted under a project path, `CORS_ORIGINS` should use
   the origin only—without the repository path.

7. Attach a persistent disk to `/var/data` if uploaded media and SQLite data
   must survive service restarts or redeployments.
8. Confirm the backend works by opening:

   ```text
   https://your-backend-url.onrender.com/health
   ```

Render’s free services can sleep after inactivity, so the first request after a
period of inactivity may take longer while the service starts.

## Configure Firebase Authentication

In the Firebase console for the project, open **Authentication → Sign-in
providers** and enable:

- Email/Password
- Google

Under **Authentication → Settings → Authorized domains**, add the deployed
GitHub Pages domain, such as:

```text
YOUR-GITHUB-USERNAME.github.io
```

Email/password accounts require email verification before login. Google
accounts do not use the email-verification step. The Firebase web configuration
is in `src/services/firebase.ts`; Firebase web configuration values are safe to
include in the frontend, but private service-account keys must never be added.

## Deploy the frontend to GitHub Pages

The repository includes `.github/workflows/deploy-pages.yml`.

1. Push the project to the repository’s `main` branch.
2. Open **Settings → Pages** on GitHub.
3. Set the Pages source to **GitHub Actions**.
4. Open **Settings → Secrets and variables → Actions → Variables**.
5. Create a repository variable named `EXPO_PUBLIC_API_URL` and set it to the
   public HTTPS Render URL, for example:

   ```text
   https://timecapsule-api.onrender.com
   ```

6. Push to `main`, or manually run the Pages workflow from the **Actions** tab.

The deployed address normally looks like:

```text
https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPOSITORY-NAME/
```

GitHub Pages hosts only the frontend. The Render backend must remain available
for groups, uploads, shared calendars, and processed recordings.

## Install the PWA on a phone

Open the deployed HTTPS Pages URL in:

- **iPhone:** Safari → Share → Add to Home Screen → Add
- **Android:** Chrome → menu → Add to Home screen or Install app

After a new deployment, hard-refresh the site or close and reopen the installed
PWA so the latest JavaScript bundle and service worker are loaded. Camera and
microphone access must be allowed. Recording requires HTTPS, except when using
an explicitly trusted local development setup.

## Using the app

1. Create an account with email/password or Google.
2. For email/password accounts, open the verification email before logging in.
3. Open **Groups** from Home to create a group or join with a group code.
4. Record from Home, My Vlog, or a group. Recordings can be saved to My Vlog
   and selected groups at the same time.
5. The recording limit is 20 seconds. Use pinch gestures on the camera preview
   to zoom and use the flash/torch control when supported by the device.
6. Use the Photo Library to upload, view, replay, expand, and delete photos and
   videos.
7. Use the personal or group calendar to add, edit, and delete events.

The Home calendar shows events occurring within the next 48 hours. Group
calendars and group media are visible to current group members.

## Verification

Run the checks from the project directory:

```sh
npm run typecheck
npm run lint
npm test
(cd backend && python -m unittest test_demo -q)
```

The GitHub Actions workflow creates the production web bundle and publishes the
generated static files to GitHub Pages. The app is intended to be used as a
web/PWA deployment; no QR-code development client or native development client
is required.

## Troubleshooting

### “Cannot reach the demo service”

- Confirm `EXPO_PUBLIC_API_URL` points to the live Render URL or the computer’s
  LAN address.
- Open the backend `/health` endpoint directly.
- Confirm `CORS_ORIGINS` exactly matches the GitHub Pages origin.
- Redeploy the frontend after changing the GitHub Actions variable.
- Hard-refresh the browser or reinstall/reopen the PWA.

### Recording stays on “Adding…”

- Confirm the Render service is awake and its `/health` endpoint responds.
- Check that the recording is no larger than the backend’s 128 MB upload limit.
- Keep the PWA open while video processing and upload finish.
- Check Render logs for video-processing or storage errors.

### Camera or microphone does not open

- Use the HTTPS GitHub Pages URL, not an unsecured HTTP page.
- Allow camera and microphone access for the browser/PWA.
- On iPhone, check Safari’s website permissions under Settings.
- Close other apps currently using the camera or microphone.

### Groups or shared media are empty

- Confirm every device is using the same deployed frontend and backend URL.
- Confirm the signed-in profile is a member of the group.
- Check Render’s logs and persistent-disk configuration.

## License

See [LICENSE](LICENSE).

