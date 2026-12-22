#!/bin/sh
# Build and publish to the gh-pages branch.
set -e
npx tsc --noEmit
npx vite build --logLevel warn
R=$(git remote get-url origin); N=$(git config user.name); M=$(git config user.email); H=$(git rev-parse --short HEAD)
cd dist; touch .nojekyll; rm -rf .git; git init -q -b gh-pages; git config user.name "$N"; git config user.email "$M"; git add -A; git commit -qm "Publish $H"; git push -qf "$R" gh-pages; rm -rf .git; echo "published $H"
