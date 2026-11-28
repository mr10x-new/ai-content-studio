# ============================================================
# AI Content Studio — Windows Setup Script
# Requires: Windows 10/11, WSL2, Docker Desktop, NVIDIA GPU
# Run as Administrator in PowerShell
# ============================================================

param(
    [switch]$SkipDockerCheck,
    [switch]$SkipWSLCheck,
    [switch]$PullOllamaModel
)

$ErrorActionPreference = "Stop"
$ProjectName = "AI Content Studio"
$ComposeFile = "$PSScriptRoot\..\docker-compose.yml"
$EnvFile = "$PSScriptRoot\..\env.example"
$EnvTarget = "$PSScriptRoot\..\.env"

# ------ Colors ------
function Write-Step  { Write-Host "`n>>> $args" -ForegroundColor Cyan }
function Write-Ok    { Write-Host "    [OK] $args" -ForegroundColor Green }
function Write-Warn  { Write-Host "    [WARN] $args" -ForegroundColor Yellow }
function Write-Fail  { Write-Host "    [FAIL] $args" -ForegroundColor Red }

Write-Host @"

  ██████╗ ██████╗ ███╗   ██╗████████╗███████╗███╗   ██╗████████╗
 ██╔════╝██╔═══██╗████╗  ██║╚══██╔══╝██╔════╝████╗  ██║╚══██╔══╝
 ██║     ██║   ██║██╔██╗ ██║   ██║   █████╗  ██╔██╗ ██║   ██║
 ██║     ██║   ██║██║╚██╗██║   ██║   ██╔══╝  ██║╚██╗██║   ██║
 ╚██████╗╚██████╔╝██║ ╚████║   ██║   ███████╗██║ ╚████║   ██║
  ╚═════╝ ╚═════╝ ╚═╝  ╚═══╝   ╚═╝   ╚══════╝╚═╝  ╚═══╝   ╚═╝

  AI Content Studio — Setup Script
  منصة إنتاج الفيديو بالذكاء الاصطناعي
"@ -ForegroundColor Magenta

# ------ Step 1: Check Administrator ------
Write-Step "Checking administrator privileges"
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Fail "This script must be run as Administrator"
    Write-Host "    Right-click PowerShell → 'Run as Administrator'" -ForegroundColor Yellow
    exit 1
}
Write-Ok "Running as Administrator"

# ------ Step 2: Check WSL2 ------
if (-not $SkipWSLCheck) {
    Write-Step "Checking WSL2"
    try {
        $wslVersion = wsl --status 2>&1 | Select-String "Default Version" | ForEach-Object { $_.Line }
        if ($wslVersion -match "2") {
            Write-Ok "WSL2 is active"
        } else {
            Write-Warn "WSL2 not detected as default. Setting WSL2 as default..."
            wsl --set-default-version 2
            Write-Ok "WSL2 set as default"
        }
    } catch {
        Write-Warn "WSL2 not installed. Installing..."
        wsl --install
        Write-Warn "WSL2 installed. Please RESTART your computer and re-run this script."
        exit 0
    }
}

# ------ Step 3: Check Docker Desktop ------
if (-not $SkipDockerCheck) {
    Write-Step "Checking Docker Desktop"
    try {
        $dockerVersion = docker --version 2>&1
        Write-Ok "Docker found: $dockerVersion"
    } catch {
        Write-Fail "Docker Desktop not found"
        Write-Host @"
    Please install Docker Desktop from:
    https://www.docker.com/products/docker-desktop/

    After installation:
    1. Enable WSL2 integration in Docker Desktop settings
    2. Enable GPU support (Settings → Resources → GPU)
    3. Re-run this script
"@ -ForegroundColor Yellow
        exit 1
    }

    # Check Docker is running
    try {
        docker info | Out-Null
        Write-Ok "Docker daemon is running"
    } catch {
        Write-Fail "Docker daemon is not running. Please start Docker Desktop and try again."
        exit 1
    }
}

# ------ Step 4: Check NVIDIA GPU + CUDA ------
Write-Step "Checking NVIDIA GPU"
try {
    $gpuInfo = nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader 2>&1
    Write-Ok "GPU detected: $gpuInfo"

    # Check CUDA in Docker
    Write-Step "Verifying NVIDIA Container Toolkit in Docker"
    $cudaTest = docker run --rm --gpus all nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04 nvidia-smi 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Ok "NVIDIA Container Toolkit is working"
    } else {
        Write-Warn "NVIDIA Container Toolkit test failed. GPU encoding may not work."
        Write-Host "    Install guide: https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/install-guide.html" -ForegroundColor Yellow
    }
} catch {
    Write-Warn "nvidia-smi not found. GPU features (h264_nvenc, XTTS acceleration) will be disabled."
    Write-Host "    CPU fallback (libx264) will be used for encoding." -ForegroundColor Yellow
}

# ------ Step 5: Create .env file ------
Write-Step "Setting up environment configuration"

if (Test-Path $EnvTarget) {
    Write-Warn ".env file already exists — skipping creation"
    Write-Host "    Edit $EnvTarget to update your configuration" -ForegroundColor Yellow
} else {
    Copy-Item $EnvFile $EnvTarget
    Write-Ok ".env file created from template"

    # Prompt for Google OAuth2 credentials
    Write-Host "`n    === Google OAuth2 Setup ===" -ForegroundColor Cyan
    Write-Host "    You need a Google Cloud project with YouTube Data API v3 enabled." -ForegroundColor White
    Write-Host "    Guide: https://console.cloud.google.com/apis/credentials" -ForegroundColor White
    Write-Host ""

    $clientId = Read-Host "    Enter your Google Client ID (or press Enter to skip)"
    $clientSecret = Read-Host "    Enter your Google Client Secret (or press Enter to skip)"

    if ($clientId -and $clientSecret) {
        (Get-Content $EnvTarget) `
            -replace "your-google-client-id.apps.googleusercontent.com", $clientId `
            -replace "your-google-client-secret", $clientSecret `
            | Set-Content $EnvTarget
        Write-Ok "Google credentials saved to .env"
    } else {
        Write-Warn "Google credentials skipped. Edit .env before connecting YouTube channels."
    }

    # Generate a random SECRET_KEY
    $randomKey = -join ((65..90) + (97..122) + (48..57) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
    (Get-Content $EnvTarget) -replace "change-me-to-a-random-32-char-secret", $randomKey | Set-Content $EnvTarget
    Write-Ok "Random SECRET_KEY generated"
}

# ------ Step 6: Build Docker images ------
Write-Step "Building Docker images (this may take 5-15 minutes on first run)"
Push-Location "$PSScriptRoot\.."
try {
    docker compose build --no-cache api worker
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Docker build failed. Check the output above for errors."
        exit 1
    }
    Write-Ok "Docker images built successfully"
} finally {
    Pop-Location
}

# ------ Step 7: Pull Ollama model ------
Write-Step "Starting Ollama service"
Push-Location "$PSScriptRoot\.."
try {
    docker compose up -d ollama redis
    Write-Host "    Waiting for Ollama to start..." -ForegroundColor Gray
    Start-Sleep -Seconds 15

    if ($PullOllamaModel) {
        Write-Step "Pulling llama3.1:8b model (this may take 10-30 minutes depending on internet speed)"
        Write-Host "    Model size: ~4.7GB" -ForegroundColor Gray
        docker compose exec ollama ollama pull llama3.1:8b
        Write-Ok "llama3.1:8b model downloaded"
    } else {
        Write-Warn "Ollama model not pulled yet. Run the following when ready:"
        Write-Host "    docker compose exec ollama ollama pull llama3.1:8b" -ForegroundColor Cyan
    }
} finally {
    Pop-Location
}

# ------ Step 8: Start all services ------
Write-Step "Starting all services"
Push-Location "$PSScriptRoot\.."
try {
    docker compose up -d
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Failed to start services. Check docker compose logs."
        exit 1
    }
    Write-Ok "All services started"
} finally {
    Pop-Location
}

# ------ Step 9: Health check ------
Write-Step "Waiting for services to be healthy (up to 90 seconds)"
$maxWait = 90
$waited = 0
$healthy = $false

while ($waited -lt $maxWait) {
    Start-Sleep -Seconds 5
    $waited += 5
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:8000/health" -UseBasicParsing -TimeoutSec 3 2>&1
        if ($response.StatusCode -eq 200) {
            $healthy = $true
            break
        }
    } catch {}
    Write-Host "    Waiting... ($waited/$maxWait seconds)" -ForegroundColor Gray
}

if ($healthy) {
    Write-Ok "Backend API is healthy at http://localhost:8000"
} else {
    Write-Warn "API health check timed out. Services may still be starting."
    Write-Host "    Check status with: docker compose ps" -ForegroundColor Yellow
    Write-Host "    Check logs with:   docker compose logs api" -ForegroundColor Yellow
}

# ------ Done ------
Write-Host @"

  ╔════════════════════════════════════════════════════════════╗
  ║           AI Content Studio — Setup Complete!              ║
  ╠════════════════════════════════════════════════════════════╣
  ║                                                            ║
  ║  Backend API:    http://localhost:8000                     ║
  ║  API Docs:       http://localhost:8000/docs                ║
  ║  Task Monitor:   http://localhost:5555  (dev profile only) ║
  ║                                                            ║
  ╠════════════════════════════════════════════════════════════╣
  ║  Next steps:                                               ║
  ║  1. Pull Ollama model (if not done):                       ║
  ║     docker compose exec ollama ollama pull llama3.1:8b     ║
  ║  2. Connect YouTube channels via the frontend              ║
  ║  3. Upload voice reference audio (with permission)         ║
  ║  4. Create your first video job                            ║
  ║                                                            ║
  ║  IMPORTANT: Videos are ALWAYS uploaded as PRIVATE.         ║
  ║  You must manually publish them from the dashboard.        ║
  ╚════════════════════════════════════════════════════════════╝
"@ -ForegroundColor Green
