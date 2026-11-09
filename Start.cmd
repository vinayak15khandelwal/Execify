@echo off
setlocal
cd /d "%~dp0"
docker compose version || goto fail
docker info >nul || goto fail
for %%L in (python node cpp) do (
  docker build -t execify-%%L:local -f Dockerfiles/%%L.Dockerfile Dockerfiles || goto fail
)
docker compose up -d --build || goto fail
docker compose exec -T api node --test checks.test.js || goto logs
docker compose exec -T api node smoke.js || goto logs
curl.exe --noproxy "*" -fsS --max-time 10 http://127.0.0.1:4180/health || goto logs
echo.
echo All checks passed. Execify is ready at http://127.0.0.1:4180
start "" "http://127.0.0.1:4180"
exit /b 0
:logs
docker compose logs --tail 30 api worker
:fail
echo Setup stopped. Check the first error above and confirm Docker Desktop is running Linux containers.
exit /b 1
