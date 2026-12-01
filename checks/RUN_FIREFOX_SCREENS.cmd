@echo off
setlocal
set "browser="
for %%D in ("%ProgramFiles%\Mozilla Firefox" "%ProgramFiles(x86)%\Mozilla Firefox" "%LOCALAPPDATA%\Mozilla Firefox" "%LOCALAPPDATA%\Programs\Mozilla Firefox") do if not defined browser if exist "%%~D\firefox.exe" set "browser=%%~D\firefox.exe"
if not defined browser if exist "%~dp0..\..\Windows-Browser-QA\runtime\qa-browsers\firefox-1572\firefox\firefox.exe" set "browser=%~dp0..\..\Windows-Browser-QA\runtime\qa-browsers\firefox-1572\firefox\firefox.exe"
if not defined browser if exist "%~dp0..\..\..\work\designers-submission\r4-mozilla\core\firefox.exe" set "browser=%~dp0..\..\..\work\designers-submission\r4-mozilla\core\firefox.exe"
if not defined browser if exist "%~dp0..\..\..\work\qa-browsers\firefox-1572\firefox\firefox.exe" set "browser=%~dp0..\..\..\work\qa-browsers\firefox-1572\firefox\firefox.exe"
if not defined browser goto missing
set "dest=%~dp0..\..\Browser-Results\Firefox-Screens-%RANDOM%-%RANDOM%"
py -3 -c "import sys; sys.exit(sys.version_info[:2] < (3, 10))" >nul 2>nul
if errorlevel 1 goto python
echo Starting Firefox with the Python selected by py -3.
py -3 "%~dp0capture_english.py" --browser firefox --binary "%browser%" --out "%dest%"
goto result
:python
python -c "import sys; sys.exit(sys.version_info[:2] < (3, 10))" >nul 2>nul
if errorlevel 1 goto missingpython
echo Starting Firefox with python from PATH.
python "%~dp0capture_english.py" --browser firefox --binary "%browser%" --out "%dest%"
:result
if errorlevel 1 goto failed
echo Screenshots and verification record saved to:
echo "%dest%"
pause
exit /b 0
:missing
echo Extract ZIP 1 completely so the included Firefox runtime is available.
pause
exit /b 1
:missingpython
echo Python 3.10 or newer could not start via py -3 or python.
echo You can open CHECK_BROWSERS.html directly in Firefox to run the offline feature checks.
pause
exit /b 1
:failed
echo Windows Firefox did not complete. Logs are in "%dest%".
pause
exit /b 1
