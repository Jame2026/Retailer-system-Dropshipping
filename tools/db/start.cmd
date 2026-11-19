@echo off
setlocal
set DIR=%~dp0
set PORT=%PGPORT%
if "%PORT%"=="" set PORT=5432

"%DIR%pg\bin\pg_ctl.exe" -D "%DIR%pgdata" status >nul 2>&1
if %ERRORLEVEL%==0 (
  echo PostgreSQL already running ^(port %PORT%^)
  exit /b 0
)

"%DIR%pg\bin\pg_ctl.exe" -D "%DIR%pgdata" -l "%DIR%postgres.log" -o "-p %PORT%" -w start
if errorlevel 1 exit /b 1
echo PostgreSQL listening on 127.0.0.1:%PORT%
