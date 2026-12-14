import fs from "node:fs";
import sharp from "sharp";
const pdf = fs.readFileSync("manual.pdf"),
  pages = [];
for (const m of pdf.toString("latin1").matchAll(/\/DCTDecode/g)) {
  let a = pdf.indexOf(Buffer.from([255, 216]), m.index);
  pages.push(pdf.subarray(a, pdf.indexOf(Buffer.from([255, 217]), a) + 2));
}
let group,
  parts = [],
  sheet = [];
const cad = fs.existsSync("../sw2026")
  ? fs
      .readdirSync("../sw2026", { recursive: true })
      .filter((x) => x.endsWith(".SLDPRT"))
  : JSON.parse(fs.readFileSync("parts.json"))
      .map((p) => p.cad)
      .filter(Boolean);
const norm = (s) =>
  s.split(/[\\/]/).pop().replace(".SLDPRT", "").replaceAll(" ", "_");
for (let row of fs.readFileSync("catalog.txt", "utf8").trim().split(/\r?\n/)) {
  if (row.startsWith("#")) {
    group = row.slice(1);
    continue;
  }
  let [id, name, ...coords] = row.split(" "),
    [page, left, top, right, bottom] = coords.map(Number),
    w = right - left,
    h = bottom - top;
  let img;
  if (w) {
    let pixels = await sharp(pages[page - 1])
      .extract({ left, top, width: w, height: h })
      .ensureAlpha()
      .raw()
      .toBuffer();
    let mask = Array.from({ length: w * h }, (_, i) => {
      let [r, g, b] = pixels.subarray(i * 4, i * 4 + 3);
      return (
        !(g - r > 23 && b - r > 35 && b > 90) &&
        !(g > b + 20 && g > 110 && r > b + 12)
      );
    });
    let best = [],
      score = 0;
    for (let i = 0; i < mask.length; i++)
      if (mask[i]) {
        let q = [i],
          s = 0;
        mask[i] = false;
        for (let j = 0; j < q.length; j++) {
          let k = q[j],
            x = k % w,
            y = Math.floor(k / w);
          s += Math.exp(-10 * ((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2));
          for (let n of [k - 1, k + 1, k - w, k + w])
            if (mask[n] && Math.abs((n % w) - x) < 2) {
              q.push(n);
              mask[n] = false;
            }
        }
        if (s > score) {
          score = s;
          best = q;
        }
      }
    let keep = new Set(best);
    if (
      id === "headlight-lens" ||
      id === "headlight-base" ||
      id === "tail-light"
    ) {
      for (let i of best) {
        const x = left + (i % w),
          y = top + Math.floor(i / w);
        if (
          (id === "headlight-lens" && x > 115 && y < 558) ||
          (id === "headlight-base" && x > 191 && y < 559) ||
          (id === "tail-light" && y < 551)
        )
          keep.delete(i);
      }
    }
    if (
      best.some(
        (i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1),
      )
    )
      console.log("edge", id);
    for (let i = 0; i < mask.length; i++)
      pixels[i * 4 + 3] = keep.has(i) ? 255 : 0;
    if (id === "hose") {
      // The scan ends at the upper edge of the rod. Round off the tip.
      const cap = Buffer.from(
        '<svg width="240" height="184" xmlns="http://www.w3.org/2000/svg"><ellipse cx="226" cy="10" rx="6" ry="5" fill="#968579" stroke="#4c4441"/></svg>',
      );
      const raw = await sharp(cap)
        .composite([
          {
            input: pixels,
            raw: { width: w, height: h, channels: 4 },
            left: 0,
            top: 8,
          },
        ])
        .png()
        .toBuffer();
      img = sharp(raw).trim({ threshold: 1 });
    } else
      img = sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).trim({
        threshold: 1,
      });
  } else {
    let rim = id === "wheelrim";
    img = sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220" width="400" height="400"><g stroke="#262e38" fill="none"><circle r="82" stroke-width="${rim ? 14 : 36}"/><circle r="${rim ? 83 : 94}" stroke="#788395" stroke-width="3"/>${rim ? Array.from({ length: 5 }, (_, i) => '<path transform="rotate(' + i * 72 + ')" d="M0 16 L-19 77 M0 16 L19 77" stroke-width="9"/>').join("") + '<circle r="16" stroke-width="13"/>' : ""}</g></svg>`,
      ),
    );
  }
  const image = "assets/cut/" + id + ".webp";
  fs.mkdirSync("assets/cut", { recursive: true });
  await img
    .resize(288, 180, { fit: "contain", background: "#0000" })
    .extend({ top: 16, bottom: 16, left: 16, right: 16, background: "#0000" })
    .webp({ lossless: true })
    .toFile(image);
  const i = parts.length,
    file =
      cad.find((x) => norm(x) === name) ||
      (id === "wheelrim" ? cad.find((x) => x.includes("輪框")) : null);
  parts.push({
    id,
    number: String(i + 1).padStart(3, "0"),
    name: file
      ? file.split(/[\\/]/).pop().slice(0, -7)
      : name.replaceAll("_", " "),
    group,
    page,
    image,
    cad: file || null,
    initiallyDone: !!file,
  });
  sheet.push({
    input: await sharp(image).resize(120, 80).png().toBuffer(),
    left: (i % 8) * 130,
    top: Math.floor(i / 8) * 88,
  });
}
fs.writeFileSync("parts.json", JSON.stringify(parts, null, 2));
await sharp({
  create: {
    width: 1040,
    height: Math.ceil(parts.length / 8) * 88,
    channels: 3,
    background: "#fff",
  },
})
  .composite(sheet)
  .png()
  .toFile("../sheet.png");
console.log(parts.length, parts.filter((x) => x.cad).length);
