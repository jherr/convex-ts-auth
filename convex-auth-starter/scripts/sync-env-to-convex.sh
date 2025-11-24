#!/bin/bash

# Script to sync environment variables from .env.local or .env to Convex
# Usage: ./scripts/sync-env-to-convex.sh or npm run sync-env

set -e  # Exit on any error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Try .env.local first, then fall back to .env
if [ -f "$PROJECT_ROOT/.env.local" ]; then
    ENV_FILE=".env.local"
    ENV_PATH="$PROJECT_ROOT/$ENV_FILE"
elif [ -f "$PROJECT_ROOT/.env" ]; then
    ENV_FILE=".env"
    ENV_PATH="$PROJECT_ROOT/$ENV_FILE"
else
    echo "❌ Error: Neither .env.local nor .env file found in $PROJECT_ROOT"
    echo "Please create a .env.local or .env file with your environment variables."
    exit 1
fi

echo "🔄 Syncing environment variables from $ENV_FILE to Convex..."

# Check if convex is available
if ! command -v npx &> /dev/null; then
    echo "❌ Error: npx is not available. Please install Node.js and npm."
    exit 1
fi

# Counter for processed variables
count=0
skipped=0

echo "📁 Reading from: $ENV_PATH"
echo ""

# Read the .env.local file line by line
while IFS= read -r line || [ -n "$line" ]; do
    # Skip empty lines and comments
    if [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]]; then
        continue
    fi
    
    # Check if line contains an equals sign
    if [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*(.*)[[:space:]]*$ ]]; then
        var_name="${BASH_REMATCH[1]}"
        var_value="${BASH_REMATCH[2]}"
        
        # Skip VITE_ variables (client-side only, exposed to browser)
        if [[ "$var_name" =~ ^VITE_ ]]; then
            echo "⏭️  Skipping VITE_ variable: $var_name (client-side only, not needed in Convex)"
            ((skipped++))
            continue
        fi
        
        # Skip CONVEX_SITE_URL (managed automatically by Convex)
        if [[ "$var_name" == "CONVEX_SITE_URL" ]]; then
            echo "⏭️  Skipping CONVEX_SITE_URL (managed automatically by Convex)"
            ((skipped++))
            continue
        fi
        
        # Variables that should be synced to Convex:
        # - URL (required by Better Auth for callbacks)
        # - GITHUB_CLIENT_ID (required by Better Auth)
        # - GITHUB_CLIENT_SECRET (required by Better Auth)
        # - CONVEX_URL (optional, server-side fallback)
        
        # Remove inline comments (everything after # including the space before it)
        if [[ "$var_value" =~ ^(.*[^[:space:]])[[:space:]]*#.*$ ]]; then
            var_value="${BASH_REMATCH[1]}"
        fi
        
        # Remove surrounding quotes if present
        if [[ "$var_value" =~ ^\"(.*)\"$ ]] || [[ "$var_value" =~ ^\'(.*)\'$ ]]; then
            var_value="${BASH_REMATCH[1]}"
        fi
        
        echo "🔧 Setting $var_name..."
        
        # Set the environment variable in Convex
        if npx convex env set "$var_name=$var_value"; then
            echo "✅ Successfully set $var_name"
            ((count++))
        else
            echo "❌ Failed to set $var_name"
            exit 1
        fi
        
        echo ""
    else
        echo "⚠️  Skipping invalid line: $line"
        ((skipped++))
    fi
done < "$ENV_PATH"

echo "🎉 Sync completed!"
echo "📊 Summary:"
echo "   - Variables set: $count"
echo "   - Lines skipped: $skipped"

if [ $count -eq 0 ]; then
    echo "⚠️  No valid environment variables found in $ENV_FILE"
    echo "Make sure your .env.local file contains variables in the format: VARIABLE_NAME=value"
fi
