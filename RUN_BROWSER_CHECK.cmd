@echo off
setlocal
where py >nul 2>nul
if errorlevel 1 goto python
py -3.13 "%~dp0checks\pc_browser_check.py"
goto finished
:python
python "%~dp0checks\pc_browser_check.py"
:finished
set "result=%errorlevel%"
echo.
pause
exit /b %result%
