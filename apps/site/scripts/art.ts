// 按固定网格画地层。背景在构建时输出，交互标记和文字留在页面上。
type Rect = (x: number, y: number, w: number, h: number, fill: string) => void;

function scene(width: number, height: number, draw: (rect: Rect, random: () => number) => void) {
  let seed = 20261231;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const shapes: string[] = [];
  const rect: Rect = (x, y, w, h, fill) => {
    const left = Math.round(x),
      top = Math.round(y);
    if (
      left >= width ||
      top >= height ||
      x + w <= 0 ||
      y + h <= 0 ||
      Math.round(x + w) === left ||
      Math.round(y + h) === top
    )
      return;
    shapes.push(
      `<path fill="${fill}" d="M${left} ${top}h${Math.round(x + w) - left}v${Math.round(y + h) - top}H${left}Z"/>`,
    );
  };
  draw(rect, random);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#8bbad6"/><stop offset="1" stop-color="#f8e9cb"/></linearGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="#4dced9"/><stop offset=".45" stop-color="#2286bb"/><stop offset="1" stop-color="#1d4879"/></linearGradient></defs>
 ${shapes.join("")}</svg>`;
}

function pine(
  r: Rect,
  x: number,
  y: number,
  size: number,
  snow = true,
  light = "#354960",
  dark = "#223149",
) {
  const u = size / 18;
  r(x - u, y - 7 * u, 2 * u, 7 * u, "#5b4342");
  for (let tier = 0; tier < 3; tier++)
    for (let i = 0; i < 7; i++) {
      const top = y + (-18 + tier * 4 + i) * u,
        half = Math.min(3 + tier, Math.floor((i + tier) / 2) + 1);
      r(x - half * u, top, half * u, u, light);
      r(x, top, half * u, u, dark);
      if (snow && i % 2 === 0 && i < 6) {
        r(x - half * u, top, (i ? 1 : half + 1) * u, u, "#fffaf1");
        if (i) r(x + (half - 1) * u, top, u, u, "#dcebf0");
      }
    }
}
function cabin(r: Rect, x: number, y: number, k: number) {
  const b = (a: number, h: number, w: number, t: number, c: string) =>
    r(x + a * k, y + h * k, w * k, t * k, c);
  b(-49, -63, 98, 63, "#784539");
  b(-43, -60, 86, 60, "#d59660");
  for (let i = 0; i < 7; i++) b(-43, -58 + 9 * i, 86, 2, "#bd7753");
  b(-29, -37, 19, 37, "#624338");
  b(-25, -33, 10, 9, "#e6ba71");
  b(7, -46, 26, 25, "#583b36");
  b(10, -43, 20, 19, "#ffdc8a");
  b(10, -35, 20, 3, "#81533f");
  b(19, -44, 3, 22, "#81533f");
  b(23, -112, 18, 48, "#624b4c");
  b(20, -117, 24, 7, "#53434a");
  for (let j = 0; j < 7; j++) {
    b(-9 - 9 * j, -110 + 8 * j, 18 + 18 * j, 9, j % 2 ? "#804333" : "#a45435");
    b(-9 - 9 * j, -110 + 8 * j, 10, 6, "#fffcf5");
    b(9 * j, -110 + 8 * j, 10, 6, "#fff6e9");
  }
  b(-66, -55, 132, 5, "#543841");
  for (let i = 0; i < 4; i++) b(27 + 7 * i, -134 - i * 11, 7 + i * 2, 8, "#e9f0ed");
}

function peaks(r: Rect, random: () => number, v: number, autumn: boolean) {
  r(0, 0, 850, v + 120, "url(#sky)");
  for (const [x, y, w, h] of [
    [94, 60, 52, 82],
    [79, 72, 82, 58],
    [87, 64, 66, 72],
  ])
    r(x, y, w, h, "#ffe7b2");
  for (const [x, y, s] of [
    [10, 113, 7],
    [183, 55, 9],
    [469, 106, 6],
    [641, 53, 7],
    [334, 137, 6],
  ])
    for (const [xx, yy, w] of [
      [0, 2, 12],
      [3, 1, 8],
      [4, 0, 3],
      [9, 1, 2],
      [14, 2, 3],
    ])
      r(x + xx * s, y + yy * s, w * s, s, "#fff9ea");
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 850; x += 8) {
      const ridge = [
        [67, 74, 146],
        [304, 138, 175],
        [473, 70, 122],
        [697, 132, 164],
      ].reduce((n, [a, b, c]) => n + b * Math.max(0, 1 - Math.abs(x - a) / c), 0);
      const y =
        8 *
        Math.round(
          (v -
            ridge +
            35 * j +
            8 * Math.sin(x * 0.058 + 4 * j) +
            11 * Math.cos(x * 0.025 + 3 * j) +
            random() * 5) /
            8,
        );
      const base = (autumn ? ["#c3af9f", "#ad8270", "#885c55"] : ["#a1b5c6", "#809bb0", "#526e86"])[
        j
      ];
      r(x, y, 8, v + 122 - y, base);
      if (!j && y < v - 58)
        r(
          x,
          y,
          8,
          Math.round((v - 58 - y) / 17 + random() * 2) * 8,
          x % 56 < 32 ? "#edf4f2" : "#dae6ed",
        );
      if (j === 2 && x % 16 === 0)
        pine(r, x, y + 18, 20 + random() * 34, false, base, autumn ? "#895151" : "#627d91");
    }
}
function rock(
  r: Rect,
  random: () => number,
  x: number,
  top: number,
  base: number,
  step: number,
  snow = true,
) {
  const beds = [
    ["#fffaf0", "#f4f8f4"],
    ["#cfebef", "#dae6e9"],
    ["#a45b40", "#b87152", "#ad684a"],
    ["#814a41", "#8b4c3a", "#9d5b43"],
    ["#6d4440", "#8d5848", "#714336"],
  ];
  for (let i = 0, y = top; y < base; i++, y += step) {
    const palette =
      beds[i] ??
      (y < 429 + 25 * Math.sin(x / 89)
        ? ["#696572", "#666271", "#59596a", "#62606e"]
        : y < 510
          ? ["#46485c", "#494c60", "#424658"]
          : y < 640
            ? ["#33384f", "#2f344a", "#383d53"]
            : ["#262941", "#252a3d", "#2a3045"]);
    const tile = palette[Math.floor(random() * palette.length)];
    r(x, y, step, step, !snow && i < 2 ? (i ? "#9d633d" : "#cb8e4e") : tile);
    if (i > 0 && random() < 0.43)
      r(
        x + Math.floor(random() * 6),
        y + Math.floor(random() * 7),
        3 + random() * 4,
        step / 5,
        random() > 0.45 ? "#fff9e31c" : "#141b2822",
      );
    if (i > 6 && random() < 0.022)
      for (const [dx, dy] of [
        [2, 7],
        [7, 2],
        [9, 8],
      ])
        r(x + dx, y + dy, 4, 4, random() < 0.5 ? "#ce8d58" : "#eab470");
  }
}
function landscape(kind: string) {
  const hero = kind === "overworld",
    biome = kind === "biomes",
    width = hero ? 850 : 706;
  return scene(width, hero ? 400 : 714, (r, random) => {
    peaks(r, random, hero ? 201 : 232, biome);
    const top = (x: number) =>
      hero
        ? Math.round(
            (237 + 46 * Math.sin(x / 133) + 45 * Math.sin(x / 73) + 13 * Math.cos(x / 32)) / 12,
          ) *
            12 +
          40
        : 239 + 14 * Math.round(8 * Math.sin((Math.PI * x) / width) + 0.7 * Math.cos(x / 37));
    if (hero || biome) r(0, 298, width, 217, "url(#water)");
    for (let x = 0; x < width; x += 14) {
      const y = top(x);
      if ((hero || biome) && y > 298) {
        if (random() < 0.64)
          r(x, 299 + random() * 64, 10 + random() * 30, 3, random() > 0.5 ? "#86c2ce" : "#e6ede4");
        if (biome) rock(r, random, x, y + 50, 720, 14, false);
        continue;
      }
      if (x % 42 === 0) pine(r, x, y + 8, 41 + random() * 77, !biome);
      if (kind !== "surface" && !biome) rock(r, random, x, y, 715, 14);
    }
    if (hero) {
      for (const x of [18, 59, 110, 174, 542, 562, 624, 698, 780, 824])
        if (top(x) < 296) pine(r, x, top(x) + 2, 70 + random() * 100);
      for (const [x, k] of [
        [436, 0.74],
        [358, 0.55],
        [556, 0.88],
        [735, 0.42],
      ]) {
        const y = top(x);
        if (y > 298) continue;
        r(x - 52 * k, y, 105 * k, 20, "#f6f2e6");
        r(x - 52 * k, y + 13, 105 * k, 28, "#8e543b");
        cabin(r, x, y, k);
      }
      for (let x = 0; x < width; x += 14) {
        const y =
          Math.round((290 + 88 * Math.sin((x + 100) / 245) + 12 * Math.cos(x / 47)) / 14) * 14;
        if (x % 84 === 0) pine(r, x, y + 10, 65 + random() * 78);
        rock(r, random, x, y, 412, 14);
      }
      return;
    }
    if (kind === "surface" || biome) {
      for (let x = 0; x < width; x += 28) {
        const y = top(x);
        if (!biome || y < 298) rock(r, random, x, y, 720, 28, !biome || x < width / 2);
      }
      return;
    }
    // 洞顶、岩壁和水面各自按方块取整。
    for (let x = 0; x < width; x += 9) {
      const d = (x - 357) / 274;
      const h = Math.sqrt(1 - d * d);
      if (!h) continue;
      const roof =
        Math.round(
          (546 - 113 * h + 19 * Math.sin(x / 26) + 13 * Math.cos(x / 52) + 13 * random()) / 9,
        ) * 9;
      const floor = Math.round((535 + 108 * h + 14 * Math.cos(x / 23) + 11 * random()) / 9) * 9;
      if (roof >= floor) continue;
      r(x, roof, 9, floor - roof, "#1b2a40");
      r(x, roof, 9, Math.min(floor - roof, 9 * (1 + Math.floor(random() * 4))), "#24334a");
      if (roof < 562 && floor > 562) {
        for (let y = 562; y < floor; y += 8) {
          const f = (y - 562) / 100;
          r(
            x,
            y,
            9,
            8,
            `rgb(${Math.round(43 - 15 * f)},${Math.round(169 - 104 * f)},${Math.round(199 - 65 * f)})`,
          );
          if (random() < 0.26) r(x, y + 1, 5 + random() * 7, 2, "#99fbff60");
        }
        r(x, 562, 9, 4, "#98eeef");
        if (random() < 0.12) r(x, roof + 42, 3, 7, "#56bac8");
      }
    }
    for (const [x, h] of [
      [166, 48],
      [182, 18],
      [198, 32],
      [461, 40],
      [476, 20],
      [544, 14],
    ]) {
      r(x, 562 - h, 12, h, "#154273");
      r(x + 3, 556 - h, 6, h - 2, "#418fb0");
      r(x + 6, 556 - h, 3, h - 2, "#69d0d8");
    }
  });
}
function mapArt(blocks: boolean) {
  return scene(706, 714, (r, random) => {
    const scale = 14;
    for (let y = 0; y < 714; y += scale)
      for (let x = 0; x < 706; x += scale) {
        const ridge = Math.round(
          (x / 2 - y / 3 + 28 * Math.sin(y / 53) + 18 * Math.cos(x / 62)) / 40,
        );
        const river = Math.abs(x - 70 - Math.floor(y / 80) * 31 - 70 * Math.cos(y / 105));
        const rock = ["#555567", "#363e54", "#3e4a62", "#495468", "#4e5360", "#2e354b"];
        const snow = ["#c8d7d9", "#dce9e8", "#e4eeea", "#f0f2e9", "#e4eae1", "#c4d5dd"];
        const tile = blocks
          ? rock[Math.floor(random() * rock.length)]
          : river < 46
            ? ["#58afc9", "#66bbcc", "#69bbc5"][Math.floor(random() * 3)]
            : snow[(ridge + 36 + Math.floor(random() * 2)) % 6];
        r(x, y, scale, scale, tile);
        if (random() < 0.18) r(x + 1, y + 5, 9, 4, blocks ? "#c7d3df34" : "#abc5ca88");
        if (blocks && random() < 0.028)
          for (const [a, b] of [
            [2, 6],
            [7, 2],
            [8, 9],
          ])
            r(x + a, y + b, 4, 4, random() > 0.4 ? "#c88353" : "#edb679");
      }
    if (blocks) return;
    const house = (x: number, y: number, w: number, h: number) => {
      r(x + 8, y + 12, w, h, "#82969f");
      r(x, y, w, h, "#8b4734");
      for (let j = 0; j < h; j += 10) r(x + 5, y + j, w - 10, 6, j < h / 2 ? "#ac5635" : "#c37649");
      r(x, y + h / 2 - 3, w, 7, "#643d3b");
      r(x + 16, y + 8, 10, 12, "#43373c");
      r(x - 4, y - 4, w + 8, 8, "#fffaf0");
      r(x - 4, y + h - 5, w + 8, 7, "#fffaf0");
    };
    for (let i = 0; i < 53; i++) {
      const x = Math.floor(random() * 50) * 14,
        y = Math.floor(random() * 51) * 14;
      if (
        (x > 135 && y > 126 && x < 590 && y < 565) ||
        Math.abs(x - 70 - y * 0.4 - 70 * Math.cos(y / 105)) < 50
      )
        continue;
      r(x - 12, y - 12, 38, 36, "#b3c3ca");
      r(x - 14, y - 21, 28, 42, "#304760");
      r(x - 21, y - 14, 42, 28, "#455e74");
      r(x - 12, y - 8, 24, 16, "#fdfaf4");
      r(x - 6, y - 14, 12, 28, "#e9f2ec");
    }
    for (let x = 0; x < 706; x += 14)
      r(x, 350 + Math.round(Math.sin(x / 96)) * 14, 14, 28, "#d7ae80");
    for (let y = 70; y < 714; y += 14)
      r(455 + Math.round(Math.sin(y / 92)) * 14, y, 28, 14, "#e0bd8b");
    for (const [x, y, w, h] of [
      [318, 84, 90, 65],
      [565, 185, 90, 80],
      [550, 446, 124, 78],
      [342, 553, 70, 105],
      [84, 422, 82, 98],
      [228, 227, 172, 105],
    ])
      house(x, y, w, h);
  });
}
export function illustrations() {
  const village = scene(342, 251, (r, rand) => {
    r(0, 0, 342, 251, "url(#sky)");
    for (let j = 0; j < 2; j++)
      for (let x = 0; x < 342; x += 8) {
        const y =
          8 *
          Math.round(
            (106 + 36 * j + 26 * Math.sin(x / 48 - 1.4 * j) + 14 * Math.sin(x / 24 + 0.7 * j)) / 8,
          );
        r(x, y, 8, 180, j ? "#728da4" : "#a2b5c2");
        if (!j && y < 98) r(x, y, 8, 12, "#edf2f4");
      }
    for (const [x, y, h] of [
      [13, 171, 69],
      [48, 177, 84],
      [89, 183, 51],
      [282, 161, 102],
      [333, 153, 114],
      [307, 157, 66],
      [70, 186, 87],
    ])
      pine(r, x, y, h);
    for (let x = 0; x < 342; x += 12)
      rock(
        r,
        rand,
        x,
        x < 48 ? 164 : x < 96 ? 176 : x < 144 ? 188 : x < 252 ? 176 : x < 288 ? 164 : 152,
        260,
        12,
      );
    cabin(r, 180, 176, 1);
    for (const x of [122, 240]) {
      for (let y = 77; y < 249; y += 7) r(x, y, 2, 4, "#155794");
      r(x - 4, 172, 9, 9, "#125898");
    }
  });
  return {
    village,
    overworld: landscape("overworld"),
    aquifer: landscape("aquifer"),
    surface: landscape("surface"),
    biomes: landscape("biomes"),
    blocks: mapArt(true),
    columns: mapArt(false),
  };
}
