@echo off
cd /d "%~dp0"
start "" "http://127.0.0.1:7842"
python serve.py --port 7842
