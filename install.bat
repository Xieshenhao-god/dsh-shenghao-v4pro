@echo off
rem 生蚝工作台 内置插件 · 一键安装（Windows 双击版）
rem 双击本文件即可安装到默认 profile；需要装到 desktop profile 时改下面 PROFILE 变量
chcp 65001 >nul
setlocal

set "PROFILE=desktop"

echo ============================================
echo   生蚝工作台 内置插件 · 安装 (Windows)
echo   Profile: %PROFILE%
echo ============================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -Profile %PROFILE%

echo.
echo 安装脚本执行完毕。按任意键退出...
pause >nul
