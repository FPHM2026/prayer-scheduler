# Regenerates demo/index.html (Scheduler) and demo/my-fphm.html (My FPHM).
# The real work is in build-demo.mjs (needs Node):  node demo/build-demo.mjs
$ErrorActionPreference = 'Stop'
node "$PSScriptRoot\build-demo.mjs"
