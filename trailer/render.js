// Renders the trailer frame by frame in headless Chrome and pipes the pixels to ffmpeg.
// No npm packages. Needs Node, Chrome and ffmpeg (set CHROME and FFMPEG if they are not on PATH).
//
//   node render.js                                   trailer.mp4, 1920x1080, 60 fps
//   node render.js --w 640 --h 360 --fps 15 --sub 4 --out draft.mp4
//   node render.js --times 13.2,30.5 --out still-%02d.png
//   node render.js --preview                         serve only, open the printed URL
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const W = arg('w', '1920'), H = arg('h', '1080'), FPS = arg('fps', '60'), SUB = arg('sub', '16'), times = arg('times', '');
const out = path.resolve(arg('out', path.join(__dirname, 'trailer.mp4'))), preview = process.argv.includes('--preview');
const audio = path.join(__dirname, 'audio.wav'), video = out.endsWith('.mp4');
const raw = ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', FPS, '-i', '-'];
const ff = preview ? null : spawn(process.env.FFMPEG || 'ffmpeg', video
  ? [...raw, ...(fs.existsSync(audio) ? ['-i', audio, '-c:a', 'aac', '-b:a', '192k'] : []),
    '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', arg('crf', '18'), '-maxrate', '11M', '-bufsize', '16M',
    '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out]
  : [...raw, '-vf', 'vflip', '-pix_fmt', 'rgb24', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let chrome, profile, frames = 0; const t0 = Date.now();

const server = http.createServer((req, res) => {
  if (req.method === 'POST') {
    const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => {
      const body = Buffer.concat(parts);
      if (req.url === '/frame') {
        if (++frames % 60 === 0) console.log(`${frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
        const go = () => res.end(); ff.stdin.write(body) ? go() : ff.stdin.once('drain', go);
      } else { res.end(); finish(body.toString()); }
    });
    return;
  }
  const f = { '/': 'index.html', '/scene.js': 'scene.js' }[req.url.split('?')[0]];
  if (!f) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); res.end(fs.readFileSync(path.join(__dirname, f)));
});
function finish(msg) {
  console.log(msg, `| ${frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  // only the Chrome started here
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(chrome.pid)]); else chrome.kill();
  ff.stdin.end(); ff.on('close', code => { server.close(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {} process.exit(code || (msg.startsWith('ERROR') ? 1 : 0)); });
}
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/?w=${W}&h=${H}&fps=${FPS}&sub=${SUB}`;
  if (preview) return console.log(url);
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'trailer-'));
  chrome = spawn(process.env.CHROME || 'chrome', ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', `--user-data-dir=${profile}`, `${url}&render=1${times ? '&times=' + times : ''}`], { stdio: 'ignore' });
});
