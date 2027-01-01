import { extentOf, parseDxf, renderDrawing, SEAT_LABEL, seatBoxes, seatKey } from "../../src/lib/dxf";
const HIDE = /defpoint|dim|anno|hatch|grid|title|border|viewport|xref|ref$|notes?$/i;
(window as unknown as { renderPlan: unknown }).renderPlan = (text: string, maxSide: number) => {
  const d = parseDxf(text);
  const hidden = new Set(d.layers.filter((l) => l.off || HIDE.test(l.name)).map((l) => l.name));
  const visible = (l: string) => !hidden.has(l);
  const ext = extentOf(d, visible)!;
  const seen = new Set<string>();
  const cand = d.labels.filter((l) => visible(l.layer) && SEAT_LABEL.test(l.text) && !seen.has(seatKey(l.text)) && seen.add(seatKey(l.text)));
  const seats = seatBoxes(d, cand, ext, visible).map((s) => ({ name: s.label.text, ...s.box }));
  const set = new Set<unknown>(cand);
  const draw = { ...d, labels: d.labels.filter((l) => !set.has(l)) };
  const ratio = (ext.maxY - ext.minY) / (ext.maxX - ext.minX);
  const w = ratio > 1 ? Math.round(maxSide / ratio) : maxSide, h = ratio > 1 ? maxSide : Math.round(maxSide * ratio);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  renderDrawing(c.getContext("2d")!, draw, ext, w, h, visible, { text: true, style: "clean" });
  return { png: c.toDataURL("image/png"), width: w, height: h, seats };
};
