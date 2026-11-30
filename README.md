# Execify
A local Python, JavaScript and C++17 playground. Use only trusted practice code on your own computer. The worker has Docker socket access. Do not expose this installation to the internet.

## Windows quick start
Start Docker Desktop with Linux containers and Compose v2. Run `Start.cmd` from the repository root. A first build needs internet and disk space for GCC and the other images. No separate Node, Redis, env file or Docker CLI install inside the app is needed. The launcher builds three images, starts Redis, the API and the worker, runs regression and language checks, and opens http://127.0.0.1:4180. Use Stop.cmd to remove the stack. Reuse Start.cmd after edits.

## Using the workspace

- **Run code** (Ctrl + Enter) uses the Input tab and reports stdout, stderr and exit status.
- **Run tests** (Ctrl + Shift + Enter) checks one to five cases. Add, duplicate or delete cases and edit the expected text. Empty means no output. Three examples accompany each starter. If you retained your own program, change the cases to match it.
- Console opens the first failing case. Select a number to compare input, expected and actual output. CRLF becomes LF and one final newline is ignored. Other spaces count.
- History saves the last ten submissions and previews in this browser. Select one to restore its code and inputs. Switching languages preserves drafts. Reset replaces only the selected language's draft and tests.
- Drag the divider or use its arrow keys. Double-click to restore the split. Escape exits the expanded editor. Editor settings include font size, wrapping and plain text mode.
- The API also accepts a cases array of objects with stdin and expected strings, each up to 16,000 UTF-8 bytes. Each suite is one job. Its cases run sequentially in separate containers, so C++ compiles once per case. Elapsed times include container startup.

## Troubleshooting
- Docker not ready or ENOENT — check that Docker Desktop is running and the local Linux engine is selected. The worker installs docker-cli in its own image. Docker Desktop policies blocking socket mounts may prevent startup.
- Port busy — check port 4180. The original ports 4000, 5173 and 6379 are not published by this stack.
- From the extracted directory, run `docker compose logs --tail 50 api worker redis` for service errors. Smoke checks consume four of the 30 submissions per 15 minutes for the internal requester. Restarting Start.cmd rebuilds changed files using the Docker build cache.
- The editor and runtime images are bundled locally during the build. No CDN is needed afterwards.
- Redis is ephemeral. Browser storage keeps drafts and the last ten submissions including inputs. Clear site data to erase drafts. Avoid personal information and secrets.

## Development
Run `npm ci` in each package directory. In server use `npm test` for isolated checks. With local Redis and the three local images built, run `npm start` and `npm run worker` in separate server terminals, then `npm run dev` in client. Use localhost:5173 with the Vite proxy. Compose serves the production client from Express instead.

POST /api/jobs accepts language (python, javascript, cpp), code and optional stdin as JSON. GET /api/jobs/:id retrieves job state. GET /health checks Redis and worker registration. The original unauthenticated dashboard is disabled. To enable it locally set EXECIFY_ADMIN_TOKEN to a random value of at least 24 characters in your shell before starting Compose. Visit /admin/queues with username admin and that token as password. It displays private job data.

## Execution flow

Express queues each request in Redis using Bull and returns a job ID. The browser polls for progress. A separate worker accepts up to three jobs at once. The worker launches a network-disabled Docker container for each run with a read-only root filesystem, 256 MB of memory and a 10-second runtime limit. C++ has an additional compile deadline. The API does not mount the Docker socket.

## Checks

Run `npm test` in the server directory for validation, rate-limit, runner and grading tests. The Windows launcher also checks all three language images and a mixed two-case submission against the running stack.

## Appearance
Graphite is the default for new profiles. Choose Editor settings → Accent to switch between Graphite, Sand, Pearl and Clay. The accent and dark or light mode are independent and saved in this browser.
