import assert from "node:assert/strict";
import { parseProjectTranslationBase, workingTranslation } from "../lib/project-translation-base";

assert.equal(parseProjectTranslationBase("asv"), undefined);
assert.equal(parseProjectTranslationBase("asv-1901"), "asv-1901");
assert.equal(workingTranslation("standard", "Standard", "ASV"), "Standard");
assert.equal(workingTranslation("asv-1901", "Standard", "ASV"), "ASV");
assert.equal(workingTranslation("asv-1901", "Standard", "  "), "Standard");
assert.equal(workingTranslation("asv-1901", "Standard", "ASV", "Project edit"), "Project edit");
assert.equal(workingTranslation("standard", "Standard", "ASV", "Project edit"), "Project edit");
console.log("Project/editor/export shared base precedence verified.");
