// Regenerates the two demo pages from the real apps. Run from the repo root
// after changing the Scheduler or My FPHM, then commit both outputs:
//   node demo/build-demo.mjs
// (Same result as pwsh demo/build-demo.ps1.)
//   demo/index.html   = preview/index.html (the admin Scheduler)
//   demo/my-fphm.html = portal/index.html  (My FPHM, signed in as the invented
//                       minister Grace Hamilton)
// Both are the REAL app code running against demo/demo-mock.js's invented
// in-memory data: no Microsoft sign-in, no SharePoint, nothing saved.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MSAL = '<script src="https://cdn.jsdelivr.net/npm/@azure/msal-browser@3/lib/msal-browser.min.js"></script>';
const NOTE = 'Every name here is invented; nothing is saved or sent, and a reload resets it. The demo pretends today is April 15, 2027.';
const must = (t, s, what) => { if(!t.includes(s)) throw new Error(`${what} not found - update build-demo.mjs`); };

// ---- Scheduler --------------------------------------------------------
let t = readFileSync(join(root, 'preview/index.html'), 'utf8');
must(t, MSAL, 'MSAL script tag (Scheduler)');
t = t.replace(MSAL, '<script src="demo-mock.js"></script>');
const banner = /🧪 <strong>PREVIEW BUILD<\/strong>.*?<\/a>/s;
if(!banner.test(t)) throw new Error('Preview banner not found - update build-demo.mjs');
t = t.replace(banner, `🎬 <strong>DEMO</strong> — sample data only. ${NOTE} <a class="btn" href="my-fphm.html">Open the My FPHM demo &rarr;</a>`);
t = t.replace('href="../intake/" target="_blank" rel="noopener"', 'href="#" onclick="alert(\'Disabled in the demo.\'); return false;"');
t = t.replace('<title>FPHM Scheduler</title>', '<title>FPHM Scheduler (Demo)</title>');
t = t.replace("navigator.serviceWorker.register('sw.js')", "Promise.reject(new Error('not in the demo'))");
writeFileSync(join(root, 'demo/index.html'), t);
console.log('Wrote demo/index.html');

// ---- My FPHM ------------------------------------------------------------
let p = readFileSync(join(root, 'portal/index.html'), 'utf8');
must(p, MSAL, 'MSAL script tag (My FPHM)');
p = p.replace(MSAL, '<script src="demo-mock.js" data-as="minister"></script>');
p = p.replace('<title>My FPHM</title>', '<title>My FPHM (Demo)</title>');
// No install bits: the demo isn't an app to put on a Home Screen.
p = p.replace('<link rel="manifest" href="manifest.webmanifest">', '');
p = p.replace('<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">', '');
p = p.replace("navigator.serviceWorker.register('sw.js')", "Promise.reject(new Error('not in the demo'))");
// A non-minister sign-in goes to the demo Scheduler, never the real one.
must(p, "window.location.href = '../';", 'Scheduler redirect');
p = p.replace("window.location.href = '../';", "window.location.href = 'index.html';");
must(p, '<body class="newlook">', 'body tag');
p = p.replace('<body class="newlook">', `<body class="newlook">
<div id="demoBanner" role="status" style="background:#474747;color:#fff;padding:12px 16px;font-size:.9rem;text-align:center;border-bottom:3px solid #aa5a3c;line-height:1.5">
  🎬 <strong style="color:#f3b48f">DEMO of My FPHM</strong>, signed in as the invented minister Grace Hamilton. ${NOTE}
  <a href="index.html" style="color:#fff;font-weight:700;white-space:nowrap">Open the Scheduler demo &rarr;</a>
</div>`);
writeFileSync(join(root, 'demo/my-fphm.html'), p);
console.log('Wrote demo/my-fphm.html');
