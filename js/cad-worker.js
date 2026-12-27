import { readCad } from './cad.js';
onmessage = async e => {
  try { postMessage({ pages: await readCad(e.data.buf, e.data.ext) }); }
  catch (err) { postMessage({ error: String(err?.message || err) }); }
};
