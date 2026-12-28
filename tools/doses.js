// Writes doses.json, the file the "Get new doses" button downloads, from app/js/reading.js.
// Run it after adding or correcting a dose: node tools/doses.js
const { writeFileSync } = require("node:fs"), { join } = require("node:path");
const { DOSES } = require("../app/js/reading.js");
const text = JSON.stringify({ homerow: "doses", doses: DOSES }, null, 1) + "\n";
if (require.main === module) writeFileSync(join(__dirname, "..", "doses.json"), text);
module.exports = text;
