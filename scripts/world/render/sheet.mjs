import sharp from 'sharp';
const [out, cols, cw, ...f] = process.argv.slice(2), C = +cols, W = +cw;
const im = await Promise.all(f.map((x) => sharp(x).resize(W).toBuffer({ resolveWithObject: true })));
const H = im[0].info.height; const R = Math.ceil(f.length / C);
await sharp({ create: { width: W * C, height: H * R, channels: 3, background: '#000' } }).composite(im.map((b, i) => ({ input: b.data, left: (i % C) * W, top: ((i / C) | 0) * H }))).jpeg({ quality: 88 }).toFile(out);
