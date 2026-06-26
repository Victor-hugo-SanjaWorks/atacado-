@echo off
cd /d "C:\Users\Thales Tomaz\Desktop\IDE\atacado_app"
echo Path: %cd%
dir ngrok.exe
ngrok.exe http 5173
