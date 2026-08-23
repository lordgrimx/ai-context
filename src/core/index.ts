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

export type {
  FillInTarget,
  IntegrationMeta,
  IntegrationOrigin,
  IntegrationPackage,
} from './types.ts';
export { MANIFEST_VERSION } from './types.ts';
export type { DetectionResult } from './detect.ts';
export { detectIntegrations } from './detect.ts';
export { LOCAL_SOURCE_NOTES, loadRegistry, resolveSelection } from './registry.ts';
export { buildPlan } from './plan.ts';
export { applyPlan } from './installer.ts';
export { emptyManifest, manifestPath, readManifest, writeManifest } from './manifest.ts';
export {
  CANONICAL_DIR,
  LOCAL_SOURCES_DIR,
  MANIFEST_PATH,
  canonicalContextDir,
  canonicalIntegrationDir,
  canonicalSkillDir,
  contentRoot,
  localIntegrationSourceDir,
  packageVersion,
} from './paths.ts';
export { setupScripts } from './setup-script.ts';
export { FILL_IN_FILE, fillInBrief } from './fill-in.ts';
export { integrationDocBody } from './integration-doc.ts';
export type {
  CandidateCommand,
  ExtractedSetup,
  FetchLike,
  FetchedReadme,
  RepoRef,
} from './readme-install.ts';
export { extractSetup, fetchReadme, integrationIdFor, parseRepoRef } from './readme-install.ts';
export type { Draft, WriteDraftResult } from './add-integration.ts';
export {
  README_EVIDENCE_FILE,
  REVIEW_FILE,
  UNCLASSIFIED,
  buildDraft,
  draftFromGitHub,
  localDraftExists,
  writeDraft,
} from './add-integration.ts';
export type { DocEntry, DocKind, DocsReport } from './docs-index.ts';
export { DOCS_ROOT, DOC_KINDS, parseFrontmatter, scanDocs } from './docs-index.ts';
export { renderIndexHtml } from './docs-html.ts';
export type { OperationOptions, OperationOutcome, Selection } from './operations.ts';
export { install, remove, status } from './operations.ts';
