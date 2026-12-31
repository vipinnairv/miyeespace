const { chromium } = require("playwright"); const fs = require("fs"); const D = __dirname;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent("<html><body></body></html>"); await p.addScriptTag({ path: D + "/render.js" });
  const cfg = JSON.parse(fs.readFileSync(D + "/floors-cfg.json", "utf8")); const out = {};
  fs.mkdirSync(D + "/out", { recursive: true });
  for (const f of cfg) {
    const r = await p.evaluate(([t]) => window.renderPlan(t, 2600), [fs.readFileSync(`${D}/${f.key}.dxf`, "utf8")]);
    fs.writeFileSync(`${D}/out/${f.key}.png`, Buffer.from(r.png.split(",")[1], "base64"));
    out[f.key] = { width: r.width, height: r.height, seats: r.seats.map((s) => ({ name: s.name, x: +s.x.toFixed(3), y: +s.y.toFixed(3), w: +s.w.toFixed(3), h: +s.h.toFixed(3) })) };
    console.log(f.key, r.width, r.height, r.seats.length, "seats");
  }
  fs.writeFileSync(D + "/out/floors.json", JSON.stringify(out));
  await b.close();
})();
