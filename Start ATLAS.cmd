@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || goto :folder
if not exist "dist\index.html" goto :missing
if not exist "scripts\server.py" goto :missing
if exist "runtime\python.exe" (
  "runtime\python.exe" -X utf8 "scripts\server.py" --open
  goto :done
)
py -3 -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 (
  py -3 -X utf8 "scripts\server.py" --open
  goto :done
)
python -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 (
  python -X utf8 "scripts\server.py" --open
  goto :done
)
echo Python 3.10+ is missing. Extract the full ATLAS Windows x64 package.
goto :failed
:done
if errorlevel 1 goto :failed
popd
exit /b 0
:missing
echo Extract the entire ATLAS desktop ZIP before opening Start ATLAS.cmd.
:failed
popd
:folder
pause
exit /b 1
