#!/bin/sh
set -eu
esbuild hosted/index.js --bundle --format=esm --target=es2022 --platform=browser --loader:.html=text --loader:.jpg=dataurl --outfile="${1:-dist/server/index.js}"
