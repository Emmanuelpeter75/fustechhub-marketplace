# FUSTECHHub Marketplace — Help & Support system
# Run this from anywhere. It copies the new/changed files into your project folder,
# preserving the folder structure. Edit $ProjectRoot if your project lives elsewhere.

$ErrorActionPreference = "Stop"

$ProjectRoot = "C:\Users\HomePC\Downloads\fustechhub-marketplace-pages\fustechhub-marketplace"
$Stage       = "C:\Users\HomePC\Downloads\fustech-help-support"

if (-not (Test-Path -LiteralPath $Stage)) {
    Write-Host "Stage folder not found: $Stage" -ForegroundColor Yellow
    Write-Host "Make sure you extracted the ZIP to a folder named 'fustech-help-support'." -ForegroundColor Yellow
    exit 1
}

Write-Host "Applying Help & Support changes to: $ProjectRoot" -ForegroundColor Cyan

# Copy every file from the stage into the project, preserving structure.
Get-ChildItem -LiteralPath $Stage -Recurse -File | ForEach-Object {
    $rel      = $_.FullName.Substring($Stage.Length + 1)
    $destFull = Join-Path $ProjectRoot $rel
    $destDir  = Split-Path $destFull -Parent
    if (-not (Test-Path -LiteralPath $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
    Copy-Item -LiteralPath $_.FullName -Destination $destFull -Force
    Write-Host "  copied  $rel" -ForegroundColor Green
}

Write-Host "`nDone. Files applied. Next steps:" -ForegroundColor Cyan
Write-Host "  1) Verify:   pnpm typecheck && pnpm test && pnpm build" -ForegroundColor White
Write-Host "  2) Preview:  pnpm dev   (open http://localhost:8788)" -ForegroundColor White
Write-Host "  3) Deploy:   pnpm deploy" -ForegroundColor White
Write-Host "`nTest these routes:" -ForegroundColor White
Write-Host "  /help-support  /faq  /contact  /terms  /privacy" -ForegroundColor White
Write-Host "  Footer links, section anchors (e.g. /help-support#buyer-payment), and question-mark help icons." -ForegroundColor White
