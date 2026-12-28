/* `@tty.link/font-kku/authoring`(CommonJS)의 타입. 모듈마다의 선언은 같은 이름의 .d.ts에 있다. */
import Model = require("./font-studio-model.js");
import Lint = require("./font-kku-lint.js");
import Sheet = require("./font-studio-sheet.js");
import Design = require("./font-studio-design-model.js");
import Glyphs = require("./font-studio-glyphs.js");
import RecipeCatalog = require("./font-studio-recipe-catalog.js");
import DesignRules = require("./font-studio-design-rules.js");
import Draw = require("./font-studio-draw-model.js");
import Bundle = require("./font-studio-bundle-model.js");
import Palette = require("./font-studio-palette-model.js");
import RuleResolution = require("./font-kku-rule-resolution.js");
import Reproducibility = require("./font-studio-reproducibility-model.js");
import Review = require("./font-studio-review-model.js");
import Provenance = require("./font-studio-provenance-model.js");
import Transactions = require("./font-studio-transactions.js");
import Refusals = require("./font-studio-refusals.js");
import Package = require("./font-studio-package.js");
import Derive = require("./font-derive.js");
import Themes = require("./themes-data.js");

export {
  Model, Lint, Sheet, Design, Glyphs, RecipeCatalog, DesignRules, Draw, Bundle, Palette,
  RuleResolution, Reproducibility, Review, Provenance, Transactions, Refusals, Package, Derive, Themes
};
