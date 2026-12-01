@echo off
setlocal
set "browser="
for %%D in ("%ProgramFiles%\Mozilla Firefox" "%ProgramFiles(x86)%\Mozilla Firefox" "%LOCALAPPDATA%\Mozilla Firefox" "%LOCALAPPDATA%\Programs\Mozilla Firefox") do if not defined browser if exist "%%~D\firefox.exe" set "browser=%%~D\firefox.exe"
if not defined browser if exist "%~dp0..\..\Windows-Browser-QA\runtime\qa-browsers\firefox-1572\firefox\firefox.exe" set "browser=%~dp0..\..\Windows-Browser-QA\runtime\qa-browsers\firefox-1572\firefox\firefox.exe"
if not defined browser if exist "%~dp0..\..\..\work\qa-browsers\firefox-1572\firefox\firefox.exe" set "browser=%~dp0..\..\..\work\qa-browsers\firefox-1572\firefox\firefox.exe"
if not defined browser goto missing
set "dest=%~dp0..\..\Browser-Results\Firefox-Screens-%RANDOM%-%RANDOM%"
where py >nul 2>nul
if errorlevel 1 goto python
py -3 "%~dp0capture_english.py" --browser firefox --binary "%browser%" --out "%dest%"
goto result
:python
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
:failed
echo Windows Firefox did not complete. Logs are in "%dest%".
pause
exit /b 1
