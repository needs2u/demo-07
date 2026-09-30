Push-Location "$PSScriptRoot\android"
try {
    .\gradlew.bat $args
} finally {
    Pop-Location
}
