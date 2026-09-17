#!/bin/bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "======================================================"
echo "📦 DevDoc Vault - Android APK Packaging Pipeline"
echo "======================================================"

# Step 1: Build latest web assets
echo "1. Compiling web application (Vite & React)..."
if [ -x "/usr/local/bin/npm" ]; then
    /usr/local/bin/npm run build
else
    npm run build
fi

# Step 2: Sync production dist to Android assets
echo "2. Syncing dist assets into android/app/src/main/assets/public..."
mkdir -p android/app/src/main/assets/public
rm -rf android/app/src/main/assets/public/*
cp -r dist/* android/app/src/main/assets/public/
echo "   Assets synced successfully."

# Step 3: Check for JDK and Android SDK
CAN_BUILD_LOCAL=false
if command -v java >/dev/null 2>&1 && command -v javac >/dev/null 2>&1; then
    if java -version >/dev/null 2>&1; then
        if [ -n "$ANDROID_HOME" ] || [ -n "$ANDROID_SDK_ROOT" ] || [ -d "$HOME/Library/Android/sdk" ]; then
            CAN_BUILD_LOCAL=true
        fi
    fi
fi

if [ "$CAN_BUILD_LOCAL" = true ]; then
    echo "3. Local Java & Android SDK detected. Compiling APK..."
    cd android
    ./gradlew assembleDebug --no-daemon
    cd "$PROJECT_ROOT"

    OUTPUT_APK="android/app/build/outputs/apk/debug/app-debug.apk"
    if [ -f "$OUTPUT_APK" ]; then
        cp "$OUTPUT_APK" "$PROJECT_ROOT/DevDocVault.apk"
        echo ""
        echo "✅ SUCCESS! Android APK generated at:"
        echo "   $PROJECT_ROOT/DevDocVault.apk"
        echo ""
        echo "📱 Transfer DevDocVault.apk to your phone and install!"
        exit 0
    fi
fi

# Step 4: Fallback options if local JDK / Android SDK not configured
echo ""
echo "ℹ️ Note: Native APK compilation requires either JDK 17+ or Docker."
echo "All Android project files and assets are completely prepared in ./android"
echo ""
echo "How to produce the .apk:"
echo "--------------------------------------------------------"
echo "Option A (Android Studio):"
echo "   Open the './android' folder in Android Studio and select:"
echo "   Build -> Build Bundle(s) / APK(s) -> Build APK(s)"
echo ""
echo "Option B (Docker 1-Command Build):"
echo "   npm run build:apk:docker"
echo "   (This outputs DevDocVault.apk directly to this folder)"
echo ""
echo "Option C (CLI with Homebrew / JDK):"
echo "   Install JDK 17 (e.g. brew install openjdk@17) and run:"
echo "   cd android && ./gradlew assembleDebug"
echo "--------------------------------------------------------"
