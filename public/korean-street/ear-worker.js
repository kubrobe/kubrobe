// Runs the speech checker away from the page, so buttons stay smooth.
importScripts('ort/ort.wasm.min.js', 'asr.js', 'tune.js');
ort.env.wasm.numThreads = 1;
onmessage = async ({ data: { id, type, args } }) => {
  try {
    let out;
    if (type === 'load') { ort.env.wasm.wasmPaths = args.base; await KoreanEar.load(ort, args.parts, args.tokens); out = true; }
    else out = await KoreanEar[type](...args);
    postMessage({ id, out });
  } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
};
