/**
 * Shared vocabulary for the whole system.
 *
 * Nothing in this file knows about any specific AI tool. Adapters depend on
 * these types; core depends on these types; the two never depend on each other.
 */

/** A single, reusable capability or behaviour. Authored as one folder under `content/skills/`. */
export interface SkillMeta {
  /** Folder name. Lowercase, kebab-case, stable forever - it is the manifest key. */
  id: string;
  /** Human readable title. */
  name: string;
  /** One sentence. Shown in the wizard and copied into tool-native stubs. */
  description: string;
  /** Semver. Bumped whenever the skill body changes in a way installs should pick up. */
  version: string;
  /** Optional free-form labels, used for grouping in `list`. */
  tags?: string[];
  /** Ids of other skills that must be installed alongside this one. */
  requires?: string[];
}

/**
 * A domain context: the combination of architecture, decisions, rules, workflows
 * and verification that lets an agent work inside one problem space.
 * Authored as one folder under `content/contexts/`.
 */
export interface ContextMeta {
  id: string;
  name: string;
  description: string;
  version: string;
  /**
   * Skill ids this context pulls in. Contexts never copy skill bodies -
   * they reference skills by id so a skill has exactly one source of truth.
   */
  skills?: string[];
  /** Relative path of the file an agent should read first. Defaults to `context.md`. */
  entry?: string;
  /**
   * Files that ship as placeholders because the CLI cannot know the project.
   *
   * Scaffolding a folder tree is only half of installing a context - a tree full
   * of `TODO` is worth nothing until somebody replaces it with what is true here.
   * These entries render into `FILL-IN.md`, the brief an agent works from, so
   * "how do I fill this in" is an artifact in the project rather than a paragraph
   * of advice in a README nobody opens.
   */
  fillIn?: FillInTarget[];
}

/** One placeholder file, and everything an agent needs in order to replace it correctly. */
export interface FillInTarget {
  /** Context-relative path, e.g. `architecture/architecture.md`. Must be a file the context ships. */
  path: string;
  /** What this file has to end up containing, in one sentence. */
  purpose: string;
  /**
   * Where the answers actually live in the target repository - config files,
   * entry points, directories to sweep. Phrased as things to go and read, because
   * the failure being prevented is an agent writing a plausible architecture from
   * its priors instead of from this codebase.
   */
  sources: string[];
  /** Checkable statements that hold once the file is done. Not a vibe. */
  done: string[];
}

/**
 * An external tool the installed context should know how to take advantage of -
 * a code index, a plugin, an MCP server. Authored under `content/integrations/`.
 *
 * This CLI never installs or runs a third-party tool. It ships the guidance an
 * agent needs to use one, reports whether the tool looks present, and prints the
 * vendor's own install command for the user to run.
 */
export interface IntegrationMeta {
  id: string;
  name: string;
  description: string;
  version: string;
  /** Upstream project page, shown to the user. */
  homepage: string;
  /**
   * Capability tags, e.g. `code-search`. Workflows depend on a capability rather
   * than on a product, so a future tool providing the same thing slots in.
   */
  provides: string[];
  /** Best-effort presence check. Project-relative paths; any hit counts. */
  detect?: { paths?: string[] };
  /** How the user installs the tool. Split by where the command actually runs. */
  setup?: IntegrationSetup;
  /**
   * Absent for the integrations that ship with this CLI - those were written and
   * reviewed by hand. Present when the definition was derived from an upstream
   * README by `aictx add`, which is a guess until somebody confirms it.
   */
  origin?: IntegrationOrigin;
}

export interface IntegrationOrigin {
  /** Commands were read out of the project's own README rather than authored here. */
  kind: 'readme';
  /** Exact URL the README was fetched from, so the extraction can be re-checked. */
  url: string;
  /** ISO timestamp of the fetch. A README from last year may describe an old installer. */
  fetchedAt: string;
  /**
   * Stays `false` until a human or an agent has checked the commands against the
   * README. Everything that runs or renders these commands says so while it is
   * false - an extracted command is a draft, and pretending otherwise is how a
   * wrong `npm i -g` ends up in somebody's shell.
   */
  reviewed: boolean;
}

export interface IntegrationSetup {
  /**
   * Commands that run in a terminal. These become the generated `setup.sh` /
   * `setup.ps1`, so they must be non-interactive and safe to re-run.
   */
  shell?: SetupCommand[];
  /**
   * Steps typed into an AI tool rather than a shell - plugin marketplace
   * commands, editor configuration. A script can only print these.
   */
  manual?: ManualStep[];
}

export interface SetupCommand {
  /** The vendor's command, verbatim. */
  run: string;
  /** One line explaining what it does, echoed before it runs. */
  description: string;
}

export interface ManualStep {
  /** Where the user types this - "Claude Code", "Cursor", ... */
  context: string;
  commands: string[];
}

/** A skill or context resolved from disk, with its file list. */
export interface Package<TMeta> {
  meta: TMeta;
  /** Absolute path of the package folder inside `content/`. */
  root: string;
  /** Paths relative to `root`, POSIX separators, metadata file excluded. */
  files: string[];
}

export type SkillPackage = Package<SkillMeta>;
export type ContextPackage = Package<ContextMeta>;
export type IntegrationPackage = Package<IntegrationMeta>;

export interface Registry {
  skills: Map<string, SkillPackage>;
  contexts: Map<string, ContextPackage>;
  integrations: Map<string, IntegrationPackage>;
}

/**
 * What core hands to an adapter. Adapters get resolved packages plus the
 * project-relative directory where the canonical copies will live, and return
 * tool-native files that point at that directory.
 */
export interface AdapterInput {
  skills: SkillPackage[];
  contexts: ContextPackage[];
  integrations: IntegrationPackage[];
  /** Project-relative canonical root, e.g. `.ai-context`. Always POSIX separators. */
  canonicalDir: string;
}

/**
 * A file an adapter wants to exist in the target project.
 *
 * `mode: 'file'` - the adapter owns the whole file.
 * `mode: 'block'` - the adapter owns only the marked region of a shared file
 *                   (AGENTS.md, GEMINI.md ...). Everything outside is untouched.
 */
export interface PlannedFile {
  /** Project-relative, POSIX separators. */
  path: string;
  contents: string;
  mode: 'file' | 'block';
  /** Who asked for this file: `core` or `adapter:<id>`. Recorded in the manifest. */
  owner: string;
}

/** What an adapter returns. `owner` is stamped on by the planner. */
export type AdapterFile = Omit<PlannedFile, 'owner'>;

export interface Adapter {
  /** Stable id, used in the manifest `targets` array and in `--target` flags. */
  id: string;
  /** Label shown in the wizard. */
  name: string;
  /** One sentence describing where this adapter writes. */
  description: string;
  /** Pure function: same input, same output. No filesystem access. */
  plan(input: AdapterInput): AdapterFile[];
}

/* ------------------------------------------------------------------ manifest */

export const MANIFEST_VERSION = 1;

export interface ManifestEntryRef {
  id: string;
  version: string;
}

export interface ManifestFile {
  /** Project-relative, POSIX separators. */
  path: string;
  /** `sha256:<hex>` of exactly the bytes this CLI wrote (whole file, or the block body). */
  hash: string;
  mode: 'file' | 'block';
  owner: string;
}

export interface Manifest {
  manifestVersion: number;
  /** Version of this CLI that last wrote the manifest. */
  cliVersion: string;
  updatedAt: string;
  skills: ManifestEntryRef[];
  contexts: ManifestEntryRef[];
  integrations: ManifestEntryRef[];
  /** Adapter ids this project is configured for. */
  targets: string[];
  files: ManifestFile[];
}

/* ------------------------------------------------------------ install result */

export type FileOutcome =
  /** Nothing on disk yet - written. */
  | 'created'
  /** On disk, matched the manifest hash, content changed upstream - rewritten. */
  | 'updated'
  /** On disk and byte-identical to what we would write - left alone. */
  | 'unchanged'
  /** On disk but does not match the manifest hash - the user edited it. */
  | 'skipped-conflict'
  /** Conflict that the caller chose to overwrite. */
  | 'overwritten';

export interface FileResult {
  path: string;
  outcome: FileOutcome;
}

export interface InstallResult {
  files: FileResult[];
  /** Files the manifest tracked that are no longer produced - removed. */
  removed: string[];
}

/**
 * Asked once per conflicting file. Returning `false` keeps the user's version
 * and leaves the manifest entry untouched.
 */
export type ConflictResolver = (path: string) => Promise<boolean> | boolean;
