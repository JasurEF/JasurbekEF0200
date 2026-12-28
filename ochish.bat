@echo off
title VL tekshiruvchi (bu oynani yopmang)
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js topilmadi. https://nodejs.org dan LTS versiyasini ornating. & pause & exit /b 1)
start "" http://localhost:8080
node serve.mjs
pause
