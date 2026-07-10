#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

# Function to determine the file extension based on content type
get_extension() {
    local content_type="$1"
    case "$content_type" in
        image/jpeg) echo "jpg" ;;
        image/png) echo "png" ;;
        image/gif) echo "gif" ;;
        text/plain) echo "txt" ;;
        application/pdf) echo "pdf" ;;
        application/zip) echo "zip" ;;
        application/json) echo "json" ;;
        application/octet-stream) echo "bin" ;;
        video/mp4) echo "mp4" ;;
        video/x-matroska) echo "mkv" ;;
        video/webm) echo "webm" ;;
        video/quicktime) echo "mov" ;;
        video/x-msvideo) echo "avi" ;;
        video/x-flv) echo "flv" ;;
        *) echo "unknown" ;; # Default for unknown content types
    esac
}

# Check if gsutil is installed
if ! command -v gsutil &> /dev/null; then
    echo "Error: gsutil is not installed. Please install the Google Cloud SDK."
    exit 1
fi

# Check if file command is installed
if ! command -v file &> /dev/null; then
    echo "Error: file command is not installed. Please install it."
    exit 1
fi

# Ensure the user provides a bucket name and destination directory
if [ "$#" -lt 2 ]; then
    echo "Usage: $0 <gcs-bucket-path> <destination-directory>"
    echo "Example: $0 gs://my-bucket-name ./downloads"
    exit 1
fi

GCS_BUCKET_PATH="$1"
DEST_DIR="$2"

# Create the destination directory if it doesn't exist
mkdir -p "$DEST_DIR"

# Download all files from the bucket
echo "Downloading files from $GCS_BUCKET_PATH to $DEST_DIR..."
gsutil -m cp -r "$GCS_BUCKET_PATH"/* "$DEST_DIR"

# Process each downloaded file
echo "Processing downloaded files..."
for file in "$DEST_DIR"/*; do
    if [ -f "$file" ]; then
        # Get the content type of the file
        content_type=$(file --mime-type -b "$file")
        # Determine the appropriate extension
        extension=$(get_extension "$content_type")
        # Rename the file with the appropriate extension
        if [ "$extension" != "unknown" ]; then
            mv "$file" "$file.$extension"
            echo "Renamed $file to $file.$extension"
        else
            echo "Skipped $file (unknown content type: $content_type)"
        fi
    fi
done

echo "All files processed."