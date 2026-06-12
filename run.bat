@echo off
echo ==========================================================
echo Starting Smart Certificate Issuance & Monitoring System...
echo ==========================================================

echo Starting backend Express API server...
start "SmartCert API Backend" cmd.exe /c "cd backend && npm start"

echo Starting frontend React Dev Server...
start "SmartCert Frontend Client" cmd.exe /c "cd frontend && npm run dev"

echo Done. Both services are booting up in separate consoles.
echo - Backend API runs on: http://localhost:5000
echo - Frontend runs on: http://localhost:5173 (or next free port)
pause
