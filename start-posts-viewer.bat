@echo off
cd /d "%~dp0"
start "" http://localhost:5173
node serve-local-static-files.js 5173
