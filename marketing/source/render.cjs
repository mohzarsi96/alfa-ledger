// node render.cjs stills 1,5,...   |  node render.cjs video out.mp4
const {chromium} = require('playwright-core'); const fs = require('fs'), path = require('path'), {spawn, execSync} = require('child_process');
const html = fs.readFileSync('video.html', 'utf8').replace('__RES__', fs.readFileSync('cap/res.json', 'utf8'));
fs.writeFileSync('video.built.html', html);
const V = process.env.V === '1', url = require('url').pathToFileURL(path.resolve('video.built.html')).href + (V ? '?v=1' : '');
(async () => {
  const b = await chromium.launch({channel: 'chrome', headless: true});
  const pg = await b.newPage({viewport: V ? {width: 1080, height: 1920} : {width: 1920, height: 1080}});
  await pg.goto(url); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(800);
  if (process.argv[2] === 'stills') {
    fs.mkdirSync('stills', {recursive: true});
    for (const t of process.argv[3].split(',').map(Number)) { await pg.evaluate(t => render(t), t); await pg.screenshot({path: `stills/${V ? 'v' : 't'}${String(t).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80}); }
  } else {
    const ff = execSync('python -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"').toString().trim();
    const fps = 30, dur = await pg.evaluate(() => DUR), n = Math.round(dur * fps);
    const p = spawn(ff, ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', process.argv[3]], {stdio: ['pipe', 'ignore', 'inherit']});
    for (let i = 0; i < n; i++) {
      await pg.evaluate(t => render(t), i / fps);
      const buf = await pg.screenshot({type: 'jpeg', quality: 95});
      if (!p.stdin.write(buf)) await new Promise(r => p.stdin.once('drain', r));
      if (i % 150 === 0) console.log('frame', i, '/', n);
    }
    p.stdin.end(); await new Promise(r => p.on('close', r));
  }
  await b.close();
})();
