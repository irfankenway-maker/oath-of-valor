// Steam starts the file directly, so start-up flags must live inside it. Electron can hang under Steam on the Deck with its
// sandbox on, and this game only ever loads its own files, so the sandbox stays off.
const fs = require('node:fs'), path = require('node:path');
exports.default = async ({ appOutDir, packager }) => {
  const bin = path.join(appOutDir, packager.executableName), real = `${bin}.bin`; fs.renameSync(bin, real);
  fs.writeFileSync(bin, `#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/${path.basename(real)}" --no-sandbox --ozone-platform=x11 "$@"\n`, { mode: 0o755 });
};
