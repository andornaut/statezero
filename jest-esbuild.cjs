const { transformSync } = require("esbuild");

// Use the production build's modern syntax target with CommonJS for Jest.
module.exports = {
  process(source, sourcefile) {
    const { code } = transformSync(source, {
      // Preserve ESM's strict mode when Jest runs the CommonJS output.
      banner: '"use strict";',
      format: "cjs",
      loader: "js",
      sourcefile,
      sourcemap: "inline",
      target: "esnext",
    });
    return { code };
  },
};
