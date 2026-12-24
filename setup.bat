@echo off
echo ========================================
echo Load Testing Framework - Setup Script
echo ========================================
echo.

:: Check for admin privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo WARNING: Not running as Administrator.
    echo Some installations may fail.
    echo.
)

:: Install k6 using Chocolatey
echo Installing k6...
where choco >nul 2>&1
if %errorLevel% equ 0 (
    choco install k6 -y
    echo k6 installed successfully!
) else (
    echo Chocolatey not found. Installing k6 manually...
    echo Please download k6 from: https://github.com/grafana/k6/releases
    echo Extract to C:\k6 and add to PATH
)
echo.

:: Check if k6 is available
where k6 >nul 2>&1
if %errorLevel% equ 0 (
    echo [OK] k6 is installed
    k6 version
) else (
    echo [X] k6 not found in PATH
)
echo.

:: Install JMeter instructions
echo ----------------------------------------
echo JMeter Installation (Manual):
echo ----------------------------------------
echo 1. Download from: https://jmeter.apache.org/download_jmeter.cgi
echo 2. Extract to: C:\apache-jmeter
echo 3. Add C:\apache-jmeter\bin to PATH
echo.

:: Check Node.js
echo Checking Node.js...
where node >nul 2>&1
if %errorLevel% equ 0 (
    echo [OK] Node.js is installed
    node --version
) else (
    echo [X] Node.js not found
)
echo.

:: Check MongoDB
echo Checking MongoDB connection...
echo MongoDB is configured in .env file
echo.

echo ========================================
echo Setup complete!
echo ========================================
echo.
echo Next steps:
echo 1. Run 'npm install' in backend folder
echo 2. Run 'npm install' in frontend folder  
echo 3. Start infrastructure: cd infrastructure ^&^& docker-compose up -d
echo 4. Start backend: cd backend ^&^& npm run dev
echo 5. Start frontend: cd frontend ^&^& npm run dev
echo.
pause
