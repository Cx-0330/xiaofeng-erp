@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PORT=8089
set OUT=out\production\xiaofeng-erp-new
if not exist "%OUT%" mkdir "%OUT%"

javac --release 11 -encoding UTF-8 -cp "lib\*" -d "%OUT%" "src\main\java\com\xiaofeng\erp\*.java"
if errorlevel 1 (
  echo 编译失败，请确认已安装 JDK 11 或更高版本，并且当前目录是项目根目录。
  pause
  exit /b 1
)

start "Xiaofeng ERP Server" /min java "-Dfile.encoding=UTF-8" -cp "%OUT%;lib\*" com.xiaofeng.erp.ErpServer %PORT%
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:%PORT%/?demo=1"
