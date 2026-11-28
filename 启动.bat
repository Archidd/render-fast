@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "PORT=5180"

set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE%" (
  where node >nul 2>nul
  if errorlevel 1 (
    echo [错误] 没找到 Node.js。请安装 Node.js 18+，或用 DSH 自带的 node 运行 scripts\serve.mjs。
    pause
    exit /b 1
  )
  set "NODE=node"
)

echo 正在启动 出图加速器 ...
start "" http://127.0.0.1:%PORT%/
"%NODE%" "scripts\serve.mjs" %PORT%
pause
