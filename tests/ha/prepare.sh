#!/usr/bin/env bash
# Prepare an entirely disposable, loopback-only HA directory. The non-user
# onboarding steps are precompleted so tests never configure cloud services.
set -euo pipefail
dir="${1:?Specify a new test directory}"
mkdir -p "$dir/www" "$dir/.storage"
if [[ -f "$dir/configuration.yaml" || -f "$dir/.storage/onboarding" ]]; then
  echo "Refusing to overwrite an existing HA configuration" >&2
  exit 1
fi
cp tests/ha/configuration.yaml tests/ha/dashboard.yaml "$dir/"
cp dist/native-more-info-card.js "$dir/www/"
printf '%s\n' '{"version":4,"minor_version":1,"key":"onboarding","data":{"done":["core_config","integration","analytics"]}}' > "$dir/.storage/onboarding"

cp tests/ha/artwork/*.jpg "$dir/www/"
