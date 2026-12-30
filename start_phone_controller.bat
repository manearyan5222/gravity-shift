@echo off
cd /d "%~dp0"
set GS_HOST=0.0.0.0
set GS_PORT=8080
echo Starting GRAVITY SHIFT PC host + Phone-as-Controller QR pairing server...
echo Keep this window open while playing with your phone controller.
echo.
python serve.py
pause
