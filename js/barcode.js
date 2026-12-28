// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Čiarové kódy EAN/UPC. Knižnica sa načíta, až keď je potrebná.
let lib;
const load = () => lib ??= import('../vendor/zxing/reader.js').then(async m => { await m.prepareZXingModule({ overrides: { locateFile: f => new URL(`../vendor/zxing/${f}`, import.meta.url).href }, fireImmediately: true }); return m; }).catch(e => { lib = null; throw e; });
export async function readCode(c) {
  const { readBarcodes } = await load();
  const r = await readBarcodes(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 });
  return r[0]?.isValid ? r[0].text : null;
}
