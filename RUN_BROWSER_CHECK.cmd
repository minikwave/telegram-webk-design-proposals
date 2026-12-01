@echo off
setlocal
py -3.13 -c "import sys; sys.exit(sys.version_info[:2] != (3, 13) or sys.maxsize <= 2**32)" >nul 2>nul
if errorlevel 1 goto python
py -3.13 "%~dp0checks\pc_browser_check.py"
goto finished
:python
python -c "import sys; sys.exit(sys.version_info[:2] != (3, 13) or sys.maxsize <= 2**32)" >nul 2>nul
if errorlevel 1 goto missingpython
python "%~dp0checks\pc_browser_check.py"
:finished
set "result=%errorlevel%"
echo.
pause
exit /b %result%
:missingpython
echo The offline browser suite needs 64-bit Python 3.13.
echo You can open checks\CHECK_BROWSERS.html directly to run the offline feature checks.
pause
exit /b 1
