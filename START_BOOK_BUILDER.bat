@echo off
title KDP 1-Click Book Generator
echo ========================================================
echo   Sivasakthi Store - Auto KDP & Etsy PDF Generator
echo ========================================================
echo.
echo 1. Starting Background PDF Service on Port 4567...
start "" /B node "d:\ANTIGRAVITY\Etsy\pdf_service.js"
timeout /t 2 /nobreak >nul
echo.
echo 2. Opening Custom Book Builder...
start "" "D:\all in one\ORGANIZED_COLORING_BOOKS\custom_book_builder.html"
echo.
echo ========================================================
echo  Ready! Do not close this window while working.
echo ========================================================
pause
