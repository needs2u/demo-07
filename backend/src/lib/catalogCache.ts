import { Request, Response } from 'express';
import { BuiltJson, buildJson, sendBuiltJson } from './jsonResponse';

// The catalog (categories, services, sub-services) is read on every app
// launch and service page but changes only when admin edits it. It was
// read from the database and turned into JSON for every request — under
// load the server spent most of its time doing that. Each response is now
// kept, ready to send, until the catalog is edited through the API (which
// clears it) or for at most a minute (for edits made any other way, e.g. a
// script, or on another server instance).
const MAX_AGE_MS = 60_000;

const cache = new Map<string, { at: number; built: BuiltJson }>();
const building = new Map<string, Promise<BuiltJson>>();
// Bumped by every edit, so a response being built when an edit lands is
// neither kept nor handed to requests that arrive after the edit.
let generation = 0;

export const invalidateCatalogCache = (): void => {
  generation++;
  cache.clear();
};

// Sends the cached response for `key`, building it with `load` when there
// is none (one build at a time per key; requests meanwhile share it).
export const sendCatalog = async (req: Request, res: Response, key: string, load: () => Promise<unknown>): Promise<void> => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < MAX_AGE_MS) {
    sendBuiltJson(req, res, hit.built);
    return;
  }
  const gen = generation;
  const buildKey = `${gen}:${key}`;
  let pending = building.get(buildKey);
  if (!pending) {
    pending = (async () => {
      const built = await buildJson(await load());
      if (gen === generation) cache.set(key, { at: Date.now(), built });
      return built;
    })().finally(() => building.delete(buildKey));
    building.set(buildKey, pending);
  }
  sendBuiltJson(req, res, await pending);
};
