/* ESM entry for the same optional authoring models as index.js. The classic
 * implementations remain usable from a script tag and require no renderer. */
import "./font-studio-util.js";
import * as ModelModule from "./font-studio-model.js";
import * as LintModule from "./font-kku-lint.js";
import * as SheetModule from "./font-studio-sheet.js";
import * as DesignModule from "./font-studio-design-model.js";
import * as GlyphsModule from "./font-studio-glyphs.js";
import * as RecipeCatalogModule from "./font-studio-recipe-catalog.js";
import * as DesignRulesModule from "./font-studio-design-rules.js";
import * as DrawModule from "./font-studio-draw-model.js";
import * as BundleModule from "./font-studio-bundle-model.js";
import * as PaletteModule from "./font-studio-palette-model.js";
import * as RuleResolutionModule from "./font-kku-rule-resolution.js";
import * as ReproducibilityModule from "./font-studio-reproducibility-model.js";
import * as ReviewModule from "./font-studio-review-model.js";
import * as ProvenanceModule from "./font-studio-provenance-model.js";
import * as TransactionsModule from "./font-studio-transactions.js";
import * as RefusalsModule from "./font-studio-refusals.js";
import * as PackageModule from "./font-studio-package.js";
import * as DeriveModule from "./font-derive.js";
import * as ThemesModule from "./themes-data.js";

// Node exposes each file's own module.exports through its namespace. Classic
// files imported by a browser have no exports and install their script globals.
// A second package can change those globals after Node has cached the first.
function ownModel(module, name) {
  return module.default ?? globalThis[name];
}

export const Model = ownModel(ModelModule, "FontStudioModel");
export const Lint = ownModel(LintModule, "FontKkuLint");
export const Sheet = ownModel(SheetModule, "FontStudioSheet");
export const Glyphs = ownModel(GlyphsModule, "FontStudioGlyphs");
export const Design = ownModel(DesignModule, "FontStudioDesign");
export const RecipeCatalog = ownModel(RecipeCatalogModule, "FontStudioRecipeCatalog");
export const DesignRules = ownModel(DesignRulesModule, "FontStudioDesignRules");
export const Draw = ownModel(DrawModule, "FontStudioDrawModel");
export const Bundle = ownModel(BundleModule, "FontStudioBundleModel");
export const Palette = ownModel(PaletteModule, "FontStudioPaletteModel");
export const RuleResolution = ownModel(RuleResolutionModule, "FontKkuRuleResolution");
export const Reproducibility = ownModel(ReproducibilityModule, "FontStudioReproducibilityModel");
export const Review = ownModel(ReviewModule, "FontStudioReviewModel");
export const Provenance = ownModel(ProvenanceModule, "FontStudioProvenanceModel");
export const Transactions = ownModel(TransactionsModule, "FontStudioTransactions");
export const Refusals = ownModel(RefusalsModule, "FontStudioRefusals");
export const Package = ownModel(PackageModule, "FontStudioPackage");
export const Derive = ownModel(DeriveModule, "FontKkuDerive");
export const Themes = ownModel(ThemesModule, "FontKkuThemes");

export default {
  Model, Lint, Sheet, Design, Glyphs, RecipeCatalog, DesignRules, Draw, Bundle, Palette,
  RuleResolution, Reproducibility, Review, Provenance, Transactions, Refusals, Package, Derive, Themes
};
