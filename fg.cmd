@echo off
rem ponytail: Atlassian Forge CLI on portable Node 24 (system node too old, "forge" on PATH is Foundry)
set "PATH=%~dp0.tools\node24;%PATH%"
"%~dp0.tools\node24\node.exe" "%APPDATA%\npm\node_modules\@forge\cli\out\bin\cli.js" %*
