@echo off
title VL tekshiruvchi
rem Avval oxirgi versiyani oladi (internet bolmasa, bori ochiladi), keyin dasturni ochadi
call "%~dp0yangila.bat" avto & start "" "%~dp0index.html" & exit /b
