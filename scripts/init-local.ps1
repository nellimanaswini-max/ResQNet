$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$file = Join-Path $root 'backend/.env'
if (!(Test-Path $file)) {
    $password = & "$root/backend/.venv/Scripts/python.exe" -c "import secrets;print(secrets.token_hex(24))"
    if (!$password) {throw 'Create the backend virtual environment first.'}
    @("POSTGRES_PASSWORD=$password", "DATABASE_URL=postgresql+psycopg://resqnet:$password@127.0.0.1:55432/resqnet") | Set-Content $file -Encoding ascii
}
if (!(Select-String -Path $file -Pattern '^JWT_SECRET_KEY=' -Quiet)) {
    $key = & "$root/backend/.venv/Scripts/python.exe" -c "import secrets;print(secrets.token_urlsafe(48))"
    if (!$key) {throw 'Unable to generate the local signing key.'}
    Add-Content $file "JWT_SECRET_KEY=$key" -Encoding ascii
}
if (!(Select-String -Path $file -Pattern '^COOKIE_SECURE=' -Quiet)) {
    Add-Content $file 'COOKIE_SECURE=false' -Encoding ascii
}
if (!(Test-Path "$root/frontend/.env.local")) {
    Copy-Item "$root/frontend/.env.example" "$root/frontend/.env.local"
}
docker compose --env-file $file -f "$root/docker/compose.yaml" up -d --wait
if ($LASTEXITCODE) {throw 'Database startup failed'}

