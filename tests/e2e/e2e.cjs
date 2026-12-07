const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const html = '<!doctype html><html><body><h1 id="h">Hello WORLD</h1><p id="p">Mixed Case Text</p>'
  + '<input id="i" value="KeepMe"><textarea id="t">KeepMe Too</textarea>'
  + '<div id="ce" contenteditable="true">Editable TEXT <span id="ce-child">Nested VALUE</span></div>'
  + '</body></html>';

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `  [${detail}]` : ''}`);
}

(async () => {
  const server = http.createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const siteA = `http://127.0.0.1:${port}/`;
  const siteB = `http://localhost:${port}/`;
  const siteApex = `http://x.test:${port}/`;
  const siteSubdomain = `http://mobile.x.test:${port}/`;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcm-e2e-'));
  // MAP sends the made-up hostnames above to the local server, so one origin can differ from another by subdomain alone.
  const launch = () => chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${root}`,
      `--load-extension=${root}`,
      '--headless=new',
      '--host-resolver-rules=MAP *.test 127.0.0.1',
    ],
  });
  let context = await launch();

  try {
    const admin = await context.newPage();
    await admin.goto('chrome://extensions');
    const infos = await admin.evaluate(async () => (await chrome.developerPrivate.getExtensionsInfo()).map((e) => [e.id, e.name]));
    const ids = infos.filter(([, name]) => name === 'Lowercase Is a Mood').map(([id]) => id);
    check('extension loads', ids.length === 1);
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${ids[0]}/popup.html`);

    const transform = (page, sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).textTransform, sel);
    const liveTabs = () => popup.evaluate(async () => {
      const out = [];
      for (const tab of await chrome.tabs.query({})) {
        try {
          if (await chrome.tabs.sendMessage(tab.id, { type: 'getState' }, { frameId: 0 })) out.push(tab.id);
        } catch {}
      }
      return out;
    });
    const send = (message, tabId) => popup.evaluate(([m, id]) => chrome.tabs.sendMessage(id, m, { frameId: 0 }), [message, tabId]);
    async function open(url) {
      const before = new Set(await liveTabs());
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForTimeout(200);
      const added = (await liveTabs()).filter((id) => !before.has(id));
      if (added.length !== 1) throw new Error(`cannot identify tab for ${url}`);
      return [page, added[0]];
    }

    const [page, tab1] = await open(siteA);
    check('default is original case', (await transform(page, '#h')) === 'none');
    check('state starts off', (await send({ type: 'getState' }, tab1)).enabled === false);
    check('toggle turns on', (await send({ type: 'toggle' }, tab1)).enabled === true);
    check('text is lowercase', (await transform(page, '#h')) === 'lowercase' && (await transform(page, '#p')) === 'lowercase');
    check('source text unchanged', (await page.textContent('#h')) === 'Hello WORLD');
    check('form value unchanged', (await page.inputValue('#i')) === 'KeepMe');
    check('input is not transformed', (await transform(page, '#i')) === 'none', await transform(page, '#i'));
    check('textarea is not transformed', (await transform(page, '#t')) === 'none', await transform(page, '#t'));
    check('contenteditable is not transformed', (await transform(page, '#ce')) === 'none', await transform(page, '#ce'));
    check('contenteditable children are not transformed', (await transform(page, '#ce-child')) === 'none', await transform(page, '#ce-child'));

    await page.evaluate(() => { document.documentElement.className = 'page-owned'; });
    await page.waitForTimeout(100);
    check('class survives the page overwriting it', (await transform(page, '#h')) === 'lowercase');
    check('state still reads on after overwrite', (await send({ type: 'getState' }, tab1)).enabled === true);

    await page.reload();
    check('persists across reload', (await transform(page, '#h')) === 'lowercase');

    const [other] = await open(siteB);
    check('other origin unaffected', (await transform(other, '#h')) === 'none');

    // The listing says x.com and mobile.x.com are separate switches, so a subdomain must not inherit the choice.
    const [apex, apexTab] = await open(siteApex);
    check('toggle turns on for the apex domain', (await send({ type: 'toggle' }, apexTab)).enabled === true);
    check('the apex domain is lowercase', (await transform(apex, '#h')) === 'lowercase');
    const [subdomain, subdomainTab] = await open(siteSubdomain);
    check('a subdomain of a switched site is a separate switch', (await transform(subdomain, '#h')) === 'none');
    await send({ type: 'toggle' }, subdomainTab);
    check('the subdomain can be switched on by itself', (await transform(subdomain, '#h')) === 'lowercase');
    check('switching the subdomain leaves the apex domain alone', (await transform(apex, '#h')) === 'lowercase');
    await send({ type: 'toggle' }, apexTab);
    await subdomain.waitForTimeout(200);
    check('switching the apex domain off leaves the subdomain on', (await transform(subdomain, '#h')) === 'lowercase');

    const [page2, tab2] = await open(siteA);
    check('second tab starts lowercase', (await transform(page2, '#h')) === 'lowercase');
    await send({ type: 'toggle' }, tab2);
    await page.waitForTimeout(300);
    check('toggle off syncs across tabs', (await transform(page, '#h')) === 'none' && (await transform(page2, '#h')) === 'none');

    await popup.bringToFront();
    await popup.reload();
    await popup.waitForTimeout(300);
    const statusText = await popup.textContent('#status');
    check('popup handles a non-scriptable page', /unavailable/i.test(statusText), statusText);
    check('popup tells the user to reload the tab', /reload this tab/i.test(statusText), statusText);
    const statusBox = await popup.evaluate(() => {
      const el = document.getElementById('status');
      const rect = el.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height), clip: getComputedStyle(el).clipPath };
    });
    check('the failure message is visible, not only announced', statusBox.height > 1 && statusBox.width > 1 && statusBox.clip === 'none', JSON.stringify(statusBox));

    // #8 reported the popup opening at 58x106 with the letters stacked as a, /, A.
    await popup.setViewportSize({ width: 58, height: 106 });
    await popup.waitForTimeout(100);
    const letters = await popup.evaluate(() => ['lowercase', 'slash', 'original'].map((id) => {
      const rect = document.getElementById(id).getBoundingClientRect();
      return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), left: Math.round(rect.left) };
    }));
    const sameLine = Math.max(...letters.map((l) => l.top)) < Math.min(...letters.map((l) => l.bottom));
    const leftToRight = letters[0].left < letters[1].left && letters[1].left < letters[2].left;
    check(
      'popup letters read a/A on one line at the reported popup width',
      sameLine && leftToRight,
      `tops=${letters.map((l) => l.top).join(',')} lefts=${letters.map((l) => l.left).join(',')}`,
    );

    const granted = await popup.evaluate(() => chrome.permissions.getAll());
    check('granted permissions are storage only', JSON.stringify(granted.permissions) === '["storage"]', JSON.stringify(granted.permissions));

    // The listing says the choice survives a restart, is stored locally, and does not sync.
    const [beforeRestart, beforeRestartTab] = await open(siteA);
    if (!(await send({ type: 'getState' }, beforeRestartTab)).enabled) await send({ type: 'toggle' }, beforeRestartTab);
    check('lowercase is on before the restart', (await transform(beforeRestart, '#h')) === 'lowercase');
    const areas = await popup.evaluate(async () => ({
      local: Object.keys(await chrome.storage.local.get(null)),
      sync: Object.keys(await chrome.storage.sync.get(null)),
    }));
    check('the choice is written to local storage', areas.local.length > 0, JSON.stringify(areas.local));
    check('nothing is written to synced storage', areas.sync.length === 0, JSON.stringify(areas.sync));

    await context.close();
    context = await launch();
    const afterRestart = await context.newPage();
    await afterRestart.goto(siteA);
    check('the choice survives a browser restart', (await transform(afterRestart, '#h')) === 'lowercase');
    const untouchedAfterRestart = await context.newPage();
    await untouchedAfterRestart.goto(siteB);
    check('a site that was never switched is still untouched after the restart', (await transform(untouchedAfterRestart, '#h')) === 'none');
  } finally {
    await context.close();
    server.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }

  console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
