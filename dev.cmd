@echo off
rem Starts the FastAPI server (port 8000) and the Next.js client (port 3000) in two windows.
rem The client proxies /api/* to the server, so open http://localhost:3000 when both are up.
setlocal
set ROOT=%~dp0

if not exist "%ROOT%server\.venv\Scripts\python.exe" (
  echo Server virtualenv not found. Run setup first - see README.md
  exit /b 1
)
if not exist "%ROOT%client\node_modules" (
  echo Client dependencies not installed. Run: cd client ^&^& npm.cmd install
  exit /b 1
)

start "Inventory API :8000" /D "%ROOT%server" cmd /k ".venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
start "Inventory UI :3000" /D "%ROOT%client" cmd /k "npm.cmd run dev"

echo API: http://localhost:8000/docs
echo App: http://localhost:3000
