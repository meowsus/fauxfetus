/**
 * SERVER-ONLY: this module pulls in fs/path, so importing it from client
 * code breaks the browser build (fs-extra resolves as a browser external).
 * Client-safe helpers live in their own modules (e.g. downloads.ts, paths.ts).
 */
import type { Catalog } from '@fauxfetus/data-generator';
import fs from 'fs-extra';
import { join } from 'path';

let catalogMemo: Catalog | null = null;

export const readCatalog = async (): Promise<Catalog> => {
	if (catalogMemo) return catalogMemo;

	const catalogPath = join(process.cwd(), 'static', 'data', 'catalog.json');
	const catalog = (await fs.readJson(catalogPath)) as Catalog;

	catalogMemo = catalog;

	return catalog;
};
