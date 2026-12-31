<#
.SYNOPSIS
  Starts NS-AFIA against the local test database ns_afia_test, with safe settings.

.DESCRIPTION
  Website on http://localhost:3110 and API on http://localhost:8110 by default.
  The real database is never opened. Emails are written as files, nothing is sent.
  Scrapers, AI calls and outside services are off. Prices are invented example companies unless -RealPrices is given.

  First run:   .\scripts\start-test.ps1 -Prepare     (creates the database, applies migrations, seeds five test people)
  Later runs:  .\scripts\start-test.ps1
  Sign-in details of the test people: update\day\TEST_SIGN_IN.txt
#>
[CmdletBinding()]
param(
    [ValidateRange(1, 65535)] [int] $ApiPort = 8110,
    [ValidateRange(1, 65535)] [int] $WebPort = 3110,
    [switch] $Prepare,
    [switch] $RealPrices
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw 'The .env file is missing. It is needed only for the address of the local PostgreSQL server.' }
if ($ApiPort -eq $WebPort) { throw 'Choose different ports for the API and the website.' }

Push-Location -LiteralPath $root
try {
    if ($Prepare) {
        & node "--env-file=$envFile" scripts/test-db.cjs migrate
        if ($LASTEXITCODE -ne 0) { throw 'Applying migrations to the test database failed.' }
        & node "--env-file=$envFile" scripts/test-db.cjs seed
        if ($LASTEXITCODE -ne 0) { throw 'Seeding the test people failed.' }
    }
    $arguments = @("--env-file=$envFile", 'scripts/start-test.cjs', '--api-port', "$ApiPort", '--web-port', "$WebPort")
    if ($RealPrices) { $arguments += '--real-prices' }
    & node @arguments
} finally {
    Pop-Location
}
