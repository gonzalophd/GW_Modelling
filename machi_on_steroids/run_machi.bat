@echo off
setlocal

:: Preguntar si desea actualizar resultados
set /p update=Paste results? (s/n): 

if /I "%update%"=="s" (
    echo.
    python paste_calibration_results.py 
) else (
    echo.
    echo Skipping results updating...
)

echo.
echo Running Machi...

REM python machi_on_steroids_v2.3.py
pause