// Rebuilds the film from the nine clips: the landscape frames (desktop) and the upright ones (mobile), with each
// chapter's motion curve. Run it once, after npm install; the site reads everything from public/film/.
// usage: npm run frames [-- <clips folder>]      (default: files/film, or ../files/film)
//   landscape: 1440 × 812, WebP quality 78, in public/film/cN/
//   upright: the middle crop of the clip in 9:16 (608 × 1080), WebP quality 70, in public/film/portrait/cN/
// Next to the clips (cN.mp4, 1916 × 1080 at 24 fps, 121 frames), curves.json holds each chapter's curve: the
// fraction of the scroll at which each frame shows up, so the camera moves at a constant pace. Without curves.json (or without a
// clip's curve), the chapter moves at a linear pace.
// Frame 0 of the first clip also becomes the hero photo (public/img/gallery.webp and gallery-portrait.webp): still at the
// top, the page shows that photo, and it has to be the same frame the film starts on.
import { spawn } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import installer from '@ffmpeg-installer/ffmpeg';
import sharp from 'sharp';

const folder = resolve(process.argv[2] ?? (existsSync('files/film') ? 'files/film' : '../files/film'));
const curves = existsSync(join(folder, 'curves.json')) ? JSON.parse(await readFile(join(folder, 'curves.json'), 'utf8')) : {};
const clips = (await readdir(folder)).filter((f) => /^c\d+\.mp4$/.test(f)).map((f) => f.slice(0, -4))
  .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
if (!clips.length) throw new Error(`no clip c1.mp4, c2.mp4... in ${folder}`);
const target = resolve('public/film');
// pan.json (optional, next to the clips): the upright crop slides sideways during a clip, so the subject stays on the phone's
// strip. { "c1": [0, -200] } = the crop starts centered and ends 200 px (of the 1920 clip) to the left, eased.
const pans = existsSync(join(folder, 'pan.json')) ? JSON.parse(await readFile(join(folder, 'pan.json'), 'utf8')) : {};

// ffmpeg comes ready inside the @ffmpeg-installer package (nothing to install on the system); if npm didn't run its
// install chmod, the permission to execute is granted here
const ffmpeg = installer.path;
if (process.platform !== 'win32') await chmod(ffmpeg, 0o755).catch(() => {});
const run = (args) => new Promise((ok, fail) => {
  const p = spawn(ffmpeg, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let error = '';
  p.stderr.on('data', (d) => { error += d; });
  p.on('error', fail);
  p.on('close', (c) => (c === 0 ? ok() : fail(new Error(`ffmpeg exited with ${c}: ${error.slice(-400)}`))));
});

for (const cap of clips) {
  const cum = curves[cap] ?? null;
  const tmp = await mkdtemp(join(tmpdir(), `film-${cap}-`));
  try {
    await run(['-v', 'error', '-i', join(folder, `${cap}.mp4`), '-vf', 'fps=24', join(tmp, '%04d.png')]);
    const pngs = (await readdir(tmp)).filter((f) => f.endsWith('.png')).sort();
    if (cum && pngs.length !== cum.length) throw new Error(`${cap}: ${pngs.length} frames in the clip, ${cum.length} in the curve`);
    const { width, height } = await sharp(join(tmp, pngs[0])).metadata();
    const crop = { left: Math.round((width - 608) / 2), top: Math.round((height - 1080) / 2), width: 608, height: 1080 };

    const sets = [
      { name: 'landscape', right: join(target, cap), w: 1280, h: 720, q: 70,
        make: (img) => img.resize(1280, 720, { fit: 'fill', kernel: 'lanczos3' }) },
      { name: 'upright', right: join(target, 'portrait', cap), w: 608, h: 1080, q: 64, make: (img, f) => {
        // the offsets are keys spread evenly over the clip ([a, b] or more), eased between each pair
        const keys = pans[cap] ?? [0, 0];
        const t = pngs.length > 1 ? pngs.indexOf(f) / (pngs.length - 1) : 0;
        const seg = Math.min(keys.length - 2, Math.floor(t * (keys.length - 1)));
        const u = t * (keys.length - 1) - seg;
        const e = u * u * (3 - 2 * u);
        const off = keys[seg] + (keys[seg + 1] - keys[seg]) * e;
        const left = Math.max(0, Math.min(width - 608, Math.round(crop.left + off * (width / 1920))));
        return img.extract({ ...crop, left });
      } },
    ];
    for (const c of sets) {
      await rm(c.right, { recursive: true, force: true });
      await mkdir(c.right, { recursive: true });
      let bytes = 0;
      const queue = [...pngs];
      await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, async () => {
        for (let f; (f = queue.shift()); ) {
          const info = await c.make(sharp(join(tmp, f)), f).webp({ quality: c.q, effort: 6 }).toFile(join(c.right, f.replace('.png', '.webp')));
          bytes += info.size;
        }
      }));
      const manifest = { count: pngs.length, fps: 24, width: c.w, height: c.h, ext: 'webp', bytes, cum };
      await writeFile(join(c.right, 'manifest.json'), JSON.stringify(manifest));
      console.log(`${cap} ${c.name}: ${pngs.length} frames ${c.w} × ${c.h}, ${(bytes / 1e6).toFixed(1)} MB`);
    }
    if (cap === clips[0]) {
      const zero = join(tmp, pngs[0]);
      await sharp(zero).webp({ quality: 86, effort: 6 }).toFile(resolve('public/img/gallery.webp'));
      await sharp(zero).extract(crop).webp({ quality: 86, effort: 6 }).toFile(resolve('public/img/gallery-portrait.webp'));
      console.log('hero photo: public/img/gallery.webp and gallery-portrait.webp (frame 0 of the first clip)');
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
console.log('done: public/film/');
