// Screenshots of the popup and the options page, light and dark, from a demo data set
// on the throwaway Gotify server (a user of its own, nothing real). Written to
// $SCREENSHOTS_DIR (default ~/screenshots: /home/node/screenshots in the e2e container;
// not a fixed name in the shared temp directory); CI uploads them with every run, so a
// pull request shows what its change looks like. docs/screenshots/ keeps copies of the
// amo-*.png ones, for the README and the addons.mozilla.org listing.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { By, until } from "selenium-webdriver";
import { GOTIFY, chrome, driver, ext, gotify, openExt, saveOptions, startFirefox, waitFor } from "./lib.mjs";

const OUT = process.env.SCREENSHOTS_DIR ?? path.join(os.homedir(), "screenshots");
const DEMO = "Basic " + Buffer.from("demo:demo-password").toString("base64");

// Demo applications: name, icon colour, icon letter.
const APPS = [["Backups", "#2e7d32", "B"], ["Monitoring", "#c62828", "M"], ["Media server", "#6a1b9a", "S"],
  ["Home", "#ef6c00", "H"]];
// Already read when the popup opens, oldest first.
const READ = [
  ["Backups", "Weekly check", "All 3 backup sets verified, no error."],
  ["Home", "Front door", "Front door opened at 18:42."],
  ["Monitoring", "Service back up", "web-01 answers again after 3 minutes of downtime."],
];
// Arrived since: highlighted, oldest first.
const UNREAD = [
  ["Media server", "Download complete", "The Grand Voyage (2026) is ready to watch."],
  ["Monitoring", "Disk almost full", "/dev/sda1 on nas is 92% full (12 GB left)."],
  ["Backups", "Nightly backup", "Backup finished: 42.3 GB in 18 min.\nReport: https://backup.example.org/report/2026-12-05"],
];

const apps = {}; // name → { id, token }
let lastRead; // id of the newest read message

const setTheme = (dark) =>
  chrome("Services.prefs.setIntPref('layout.css.prefers-color-scheme.content-override', arguments[0]);", dark ? 0 : 1);

const shots = {}; // name → PNG, base64
async function save(name, png) {
  shots[name] = png;
  await fs.writeFile(path.join(OUT, `${name}.png`), png, "base64");
}
const shoot = async (name, element) => save(name, await element.takeScreenshot());

// A square icon with a letter on a coloured background, drawn by the browser.
async function icon(colour, letter) {
  const b64 = await ext(`
    const c = new OffscreenCanvas(128, 128), g = c.getContext("2d");
    g.fillStyle = args[0]; g.beginPath(); g.roundRect(0, 0, 128, 128, 28); g.fill();
    g.fillStyle = "#fff"; g.font = "bold 72px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(args[1], 64, 68);
    const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
    let s = ""; for (const x of bytes) s += String.fromCharCode(x);
    return btoa(s);`, colour, letter);
  return new Blob([Buffer.from(b64, "base64")], { type: "image/png" });
}

const push = (app, [, title, message]) =>
  gotify("POST", "/message", { auth: apps[app].token, body: { title, message, priority: 5 } });

before(async () => {
  await fs.mkdir(OUT, { recursive: true });
  await startFirefox({ "layout.css.devPixelsPerPx": "2" });
  await driver.manage().window().setRect({ width: 900, height: 1400 });
  await gotify("POST", "/user", { body: { name: "demo", pass: "demo-password", admin: false } });
  await openExt("options.html"); // an extension page, for icon()
  for (const [name, colour, letter] of APPS) {
    apps[name] = await gotify("POST", "/application", { auth: DEMO, body: { name } });
    const form = new FormData();
    form.append("file", await icon(colour, letter), "icon.png");
    const res = await fetch(`${GOTIFY}/application/${apps[name].id}/image`,
      { method: "POST", headers: { Authorization: DEMO }, body: form });
    assert.ok(res.ok, `icon upload: HTTP ${res.status}`);
  }
  for (const m of READ) lastRead = (await push(m[0], m)).id;
  const { token } = await gotify("POST", "/client", { auth: DEMO, body: { name: "Firefox" } });
  assert.match(await saveOptions({ url: GOTIFY, token, interval: 1 }), /Connected as demo\./);
  await waitFor("first poll", async () => (await ext('return (await browser.storage.local.get("lastReadId")).lastReadId;')) === lastRead);
  for (const m of UNREAD) await push(m[0], m);
});

after(async () => { await driver?.quit(); });

for (const theme of ["light", "dark"]) {
  test(`popup, ${theme}`, async () => {
    await setTheme(theme === "dark");
    await ext("await browser.storage.local.set(args[0]);", { lastReadId: lastRead, lastNotifiedId: lastRead });
    await openExt("popup.html");
    await driver.wait(until.elementsLocated(By.css("#list li")), 15000);
    assert.equal((await driver.findElements(By.css("#list li.unread"))).length, UNREAD.length);
    await waitFor("icons loaded", () => driver.executeScript(
      "return [...document.images].every((i) => i.complete && i.naturalWidth > 0);"));
    await shoot(`popup-${theme}`, await driver.findElement(By.css("body")));
  });

  test(`options, ${theme}`, async () => {
    await setTheme(theme === "dark");
    await openExt("options.html");
    await driver.wait(until.elementLocated(By.css("body[data-ready]")), 15000);
    // what a user sees while filling it in: their https server, not the test server
    const url = await driver.findElement(By.id("url"));
    await url.clear();
    await url.sendKeys("https://gotify.example.org");
    await driver.executeScript("document.activeElement.blur();");
    await shoot(`options-${theme}`, await driver.findElement(By.css("form")));
  });
}

// addons.mozilla.org wants 1280×800 screenshots: light and dark side by side, on a
// neutral background, drawn by the browser.
test("addons.mozilla.org: 1280×800, light and dark side by side", async () => {
  await openExt("options.html");
  for (const kind of ["popup", "options"]) {
    const png = await ext(`
      const [W, H, GAP] = [1280, 800, 48];
      const imgs = await Promise.all(args.map((b64) => createImageBitmap(
        new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], { type: "image/png" }))));
      const scale = Math.min((H - 2 * GAP) / Math.max(...imgs.map((i) => i.height)),
        (W - 3 * GAP) / imgs.reduce((sum, i) => sum + i.width, 0));
      const c = new OffscreenCanvas(W, H), g = c.getContext("2d");
      g.fillStyle = "#dfe5ee";
      g.fillRect(0, 0, W, H);
      const total = imgs.reduce((sum, i) => sum + i.width * scale, 0) + GAP * (imgs.length - 1);
      let x = (W - total) / 2;
      for (const img of imgs) {
        const [w, h] = [img.width * scale, img.height * scale], y = (H - h) / 2;
        g.save();
        g.shadowColor = "rgba(0, 0, 0, 0.3)";
        g.shadowBlur = 24;
        g.fillRect(x, y, w, h);
        g.restore();
        g.drawImage(img, x, y, w, h);
        x += w + GAP;
      }
      const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
      let s = ""; for (const b of bytes) s += String.fromCharCode(b);
      return btoa(s);`, shots[`${kind}-light`], shots[`${kind}-dark`]);
    await save(`amo-${kind}`, png);
  }
});
