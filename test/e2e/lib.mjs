// Shared by the end-to-end tests: a real Gotify server, the real extension in headless
// Firefox ESR driven through geckodriver, and helpers to act on both.
import path from "node:path";
import { Builder, By, until } from "selenium-webdriver";
import firefox from "selenium-webdriver/firefox.js";

export const GOTIFY = process.env.GOTIFY_URL ?? "http://gotify";
export const ADMIN = "Basic " + Buffer.from(`admin:${process.env.GOTIFY_ADMIN_PASS ?? "admin"}`).toString("base64");
const EXT_ID = "gotify-unread@slecorvec";
const EXT_UUID = "6f1c2a3e-0b7d-4e59-9a41-2d8f5c0e7b13"; // pinned so pages have a known URL
export const EXT = `moz-extension://${EXT_UUID}`;
const SRC = path.resolve(import.meta.dirname, "../../src");

export let driver; // live binding: set by startFirefox()
export let optionsOpenedOnInstall = false; // set by startFirefox()

// A Gotify API call, authenticated as a user (Basic) or with an app/client token.
export async function gotify(method, url, { auth = ADMIN, body } = {}) {
  const headers = auth.startsWith("Basic ") ? { Authorization: auth } : { "X-Gotify-Key": auth };
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(GOTIFY + url, { method, headers, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`${method} ${url}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

export async function waitFor(what, fn, timeout = 15000) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e; }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`timeout waiting for ${what} (last: ${last})`);
}

// Runs an async function body inside the current extension page (browser.* available).
export async function ext(body, ...args) {
  const r = await driver.executeAsyncScript(
    `const done = arguments[arguments.length - 1];
     (async (...args) => { ${body} })(...Array.from(arguments).slice(0, -1))
       .then((v) => done({ v }), (e) => done({ e: String(e) }));`, ...args);
  if (r.e) throw new Error(r.e);
  return r.v;
}

// Runs a script in the browser chrome (system principal), then comes back to the content.
export async function chrome(script, ...args) {
  await driver.setContext(firefox.Context.CHROME);
  try { return await driver.executeScript(script, ...args); }
  finally { await driver.setContext(firefox.Context.CONTENT); }
}

// WebDriver may not navigate to moz-extension:// pages: load them from the browser
// chrome into the current tab.
export async function openExt(page) {
  await driver.executeScript("window.__stale = true;"); // the old document, until replaced
  await chrome("openTrustedLinkIn(arguments[0], 'current');", `${EXT}/${page}`);
  await waitFor(`${page} loaded`, async () =>
    (await driver.getCurrentUrl()).startsWith(`${EXT}/${page}`) &&
    (await driver.executeScript("return !window.__stale && document.readyState === 'complete';")));
}

// Fills the options page as a user would, submits it, returns the status line.
export async function saveOptions({ url, token, interval }) {
  await openExt("options.html");
  await driver.wait(until.elementLocated(By.css("body[data-ready]")), 15000); // stored values filled in
  for (const [id, value] of Object.entries({ url, token, interval })) {
    const input = await driver.findElement(By.id(id));
    await input.clear();
    await input.sendKeys(String(value));
  }
  await driver.findElement(By.css("button[type=submit]")).click();
  const status = await driver.findElement(By.id("status"));
  await driver.wait(async () => (await status.getText()) !== "", 15000);
  return status.getText();
}

// Waits for the server, starts Firefox with the extension installed as a temporary add-on.
export async function startFirefox(prefs = {}) {
  await waitFor("Gotify server", async () => (await fetch(`${GOTIFY}/version`)).ok, 60000);
  const options = new firefox.Options()
    .addArguments("-headless")
    .setBinary(process.env.FIREFOX_BIN ?? "/usr/bin/firefox-esr")
    .setPreference("extensions.webextensions.uuids", JSON.stringify({ [EXT_ID]: EXT_UUID }))
    // grant optional host permissions without the doorhanger a user would click
    .setPreference("extensions.webextOptionalPermissionPrompts", false)
    // no D-Bus notification daemon in the container: Firefox's own alert windows, which
    // stay open long enough for notifications.getAll() to see them
    .setPreference("alerts.useSystemBackend", false);
  for (const [name, value] of Object.entries(prefs)) options.setPreference(name, value);
  driver = await new Builder().forBrowser("firefox").setFirefoxOptions(options)
    .setFirefoxService(new firefox.ServiceBuilder(process.env.GECKODRIVER ?? "/usr/local/bin/geckodriver")
      .addArguments("--allow-system-access")) // chrome context, for openExt()
    .build();
  const home = await driver.getWindowHandle();
  await driver.installAddon(SRC, true);
  // A first install opens the options (inside about:addons), in the blank start tab or a
  // new one: note it, leave it, and come back to the start tab, where the tests run.
  optionsOpenedOnInstall = await waitFor("options opened on install", async () => {
    for (const h of await driver.getAllWindowHandles()) {
      await driver.switchTo().window(h);
      if (!(await driver.getCurrentUrl()).startsWith("about:addons")) continue;
      if (h === home) await driver.get("about:blank");
      else await driver.close();
      return true;
    }
    return false;
  }).catch(() => false);
  await driver.switchTo().window(home);
  return driver;
}
