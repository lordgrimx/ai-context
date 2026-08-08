/** Public surface of the core. Adapters and the CLI import from here. */
export type {
  Adapter,
  AdapterFile,
  AdapterInput,
  ContextMeta,
  ContextPackage,
  ConflictResolver,
  FileOutcome,
  FileResult,
  InstallResult,
  Manifest,
  ManifestFile,
  PlannedFile,
  Registry,
  SkillMeta,
  SkillPackage,
} from './types.ts';

export type { IntegrationMeta, IntegrationPackage } from './types.ts';
export { MANIFEST_VERSION } from './types.ts';
export type { DetectionResult } from './detect.ts';
export { detectIntegrations } from './detect.ts';
export { loadRegistry, resolveSelection } from './registry.ts';
export { buildPlan } from './plan.ts';
export { applyPlan } from './installer.ts';
export { emptyManifest, manifestPath, readManifest, writeManifest } from './manifest.ts';
export {
  CANONICAL_DIR,
  MANIFEST_PATH,
  canonicalIntegrationDir,
  contentRoot,
  packageVersion,
} from './paths.ts';
export { setupScripts } from './setup-script.ts';
export type { DocEntry, DocKind, DocsReport } from './docs-index.ts';
export { DOCS_ROOT, DOC_KINDS, parseFrontmatter, scanDocs } from './docs-index.ts';
export { renderIndexHtml } from './docs-html.ts';
export type { OperationOptions, OperationOutcome, Selection } from './operations.ts';
export { install, remove, status } from './operations.ts';
