import { Request, Response } from 'express';
import { promisify } from 'util';
import zlib from 'zlib';

// A JSON body built once and kept as bytes, plain and gzipped. Used for the
// big responses (the catalog, the admin's booking list): they were turned
// into JSON again for every request, and sent uncompressed — the
// sub-service list alone is about 1 MB.
export interface BuiltJson {
  json: Buffer;
  gzip: Buffer;
}

const gzipAsync = promisify(zlib.gzip);

// Level 1 for the very large ones: most of the size comes off at any
// level, and it costs a fraction of the time of the default.
export const buildJson = async (data: unknown): Promise<BuiltJson> => {
  const json = Buffer.from(JSON.stringify(data));
  const gzip = await gzipAsync(json, { level: json.length > 5_000_000 ? 1 : 6 });
  return { json, gzip };
};

// Sends it the way res.json() does (same Content-Type, Express's ETag and
// 304 handling through res.send), gzipped when the client accepts it —
// browsers and the apps' HTTP clients do, and unpack it themselves.
export const sendBuiltJson = (req: Request, res: Response, built: BuiltJson): void => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.vary('Accept-Encoding');
  if (/\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''))) {
    res.setHeader('Content-Encoding', 'gzip');
    res.send(built.gzip);
  } else {
    res.send(built.json);
  }
};
