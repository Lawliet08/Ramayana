// node tools/shot.js out.png '<json for show()>'
const { chromium } = require('playwright');
(async () => {
  const [out, spec] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 800 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto('file://' + __dirname + '/preview.html');
  await p.waitForFunction(() => window.ready, null, { timeout: 20000 });
  await p.evaluate(s => window.show(JSON.parse(s)), spec);
  await p.locator('#c').screenshot({ path: out });
  if (errs.length) console.log('ERR', errs.slice(0, 5).join('\n'));
  await b.close();
})();
