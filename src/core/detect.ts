import type { IntegrationPackage } from './types.ts';
import { fromPosix, pathExists } from '../utils/fs.ts';

export interface DetectionResult {
  id: string;
  name: string;
  /** True when one of the integration's marker paths exists in the project. */
  present: boolean;
  /** The marker that matched, for a specific message. */
  matched?: string;
  homepage: string;
  install: { label: string; command: string }[];
}

/**
 * Best-effort check for whether an external tool is already set up here.
 *
 * Deliberately limited: it looks only for project-relative markers, and only
 * reads. This CLI does not install, configure or run third-party tools - it
 * reports what it sees and prints the vendor's own command for the user to run.
 *
 * A `false` therefore means "no marker in this project", never "not installed" -
 * several of these tools install globally or as an editor plugin, which nothing
 * inside the project directory can observe.
 */
export async function detectIntegrations(
  projectRoot: string,
  integrations: IntegrationPackage[],
): Promise<DetectionResult[]> {
  return Promise.all(
    integrations.map(async (integration) => {
      const markers = integration.meta.detect?.paths ?? [];
      let matched: string | undefined;
      for (const marker of markers) {
        if (await pathExists(fromPosix(projectRoot, marker))) {
          matched = marker;
          break;
        }
      }
      return {
        id: integration.meta.id,
        name: integration.meta.name,
        present: matched !== undefined,
        matched,
        homepage: integration.meta.homepage,
        install: integration.meta.install ?? [],
      };
    }),
  );
}
