import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const config = JSON.parse(await fs.readFile(path.resolve("profile/config.json"), "utf8"));
const cardsDir = path.resolve("profile/cards");
await fs.mkdir(cardsDir, { recursive: true });

let githubData = null;
let usingSampleData = false;
try {
  githubData = JSON.parse(await fs.readFile(path.resolve("profile/data/github.json"), "utf8"));
} catch {
  usingSampleData = true;
}

const sampleData = {
  stats: {
    commits: 142,
    prs: 8,
    issues: 5,
    stars: 14,
    repos: 12,
    followers: 28
  },
  languages: [
    { name: "Python", color: "#3572A5", pct: 48 },
    { name: "R", color: "#198CE7", pct: 22 },
    { name: "SQL", color: "#E38C00", pct: 14 },
    { name: "HTML", color: "#E34C26", pct: 10 },
    { name: "JavaScript", color: "#F1E05A", pct: 6 }
  ],
  calendar: (() => {
    const weeks = [];
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 52 * 7);
    for (let w = 0; w < 52; w++) {
      const contributionDays = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(start);
        dt.setDate(start.getDate() + w * 7 + d);
        const seed = (w * 7 + d) * 2654435761;
        const count = (seed % 11) > 4 ? (seed % 7) : 0;
        contributionDays.push({
          date: dt.toISOString().slice(0, 10),
          contributionCount: count
        });
      }
      weeks.push({ contributionDays });
    }
    return {
      totalContributions: 312,
      weeks,
      longestStreak: { count: 14, start: "2026-08-04", end: "2026-08-17" },
      currentStreak: { count: 4, start: "2026-12-12", end: "2026-12-15" }
    };
  })()
};

const data = githubData || sampleData;

let fontRegularBuf = null;
let fontBoldBuf = null;
try {
  fontRegularBuf = await fs.readFile(
    path.resolve("node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2")
  );
  fontBoldBuf = await fs.readFile(
    path.resolve("node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2")
  );
} catch {
  console.warn("JetBrains Mono font files not found in node_modules; using system monospace fallback.");
}

async function buildFontCss(textSample) {
  const uniqueChars = Array.from(new Set((textSample + " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-_()[]/$->").split(""))).join("");
  if (!fontRegularBuf || !fontBoldBuf) {
    return "";
  }
  try {
    const regSub = await subsetFont(fontRegularBuf, uniqueChars, { targetFormat: "woff2" });
    const boldSub = await subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" });
    return `
      @font-face {
        font-family: 'JetBrains Mono';
        font-style: normal;
        font-weight: 400;
        src: url('data:font/woff2;base64,${Buffer.from(regSub).toString("base64")}') format('woff2');
      }
      @font-face {
        font-family: 'JetBrains Mono';
        font-style: normal;
        font-weight: 700;
        src: url('data:font/woff2;base64,${Buffer.from(boldSub).toString("base64")}') format('woff2');
      }
    `;
  } catch {
    return "";
  }
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

const FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
};

const ICON_FALLBACKS = {
  sql: "M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3v12c0 1.66-3.58 3-8 3s-8-1.34-8-3V6zm8 1c-3.31 0-6 .9-6 2s2.69 2 6 2 6-.9 6-2-2.69-2-6-2zm0 6c-2.67 0-4.93-.58-6-1.42V14c0 1.1 2.69 2 6 2s6-.9 6-2v-2.42c-1.07.84-3.33 1.42-6 1.42zm0 5c-2.67 0-4.93-.58-6-1.42V18c0 1.1 2.69 2 6 2s6-.9 6-2v-2.42c-1.07.84-3.33 1.42-6 1.42z",
  excel: "M4 4h10l6 6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm4.5 6.5L11 14l-2.5 3.5h2l1.5-2.2 1.5 2.2h2L13 14l2.5-3.5h-2L12 12.7l-1.5-2.2h-2z",
  email: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v.4l8 5.2 8-5.2V7H4zm16 10V9.8l-7.45 4.84a1 1 0 0 1-1.1 0L4 9.8V17h16z",
  linkedin: "M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"
};

function getIconPath(name) {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const map = {
    python: "siPython",
    r: "siR",
    cloudflare: "siCloudflare",
    wordpress: "siWordpress",
    notion: "siNotion",
    instagram: "siInstagram",
    facebook: "siFacebook",
    linkedin: "siLinkedin",
    github: "siGithub",
    gmail: "siGmail"
  };
  const siKey = map[key];
  if (siKey && simpleIcons[siKey]?.path) {
    return simpleIcons[siKey].path;
  }
  return ICON_FALLBACKS[key] || "M12 2L2 7l10 5 10-5-10-5zm0 8l-10 5 10 5 10-5-10-5z";
}

async function getAvatarGrid() {
  const candidates = [
    path.resolve("profile/avatar.jpg"),
    path.resolve("profile/avatar.png"),
    path.resolve("profile/data/avatar.png")
  ];
  for (const file of candidates) {
    try {
      const buf = await fs.readFile(file);
      const raw = await sharp(buf).resize(40, 40, { fit: "cover" }).grayscale().raw().toBuffer();
      return Array.from(raw);
    } catch {
      // try next
    }
  }
  // Clean geometric portrait silhouette fallback if no image is present yet
  const grid = new Array(1600).fill(240);
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const dx = x - 20;
      const dyHead = y - 14;
      const inHead = dx * dx + dyHead * dyHead <= 64;
      const inShoulders = y >= 24 && Math.abs(dx) <= (y - 14) * 0.95 && y <= 38;
      if (inHead || inShoulders) {
        grid[y * 40 + x] = 60 + ((x + y) % 3) * 30;
      }
    }
  }
  return grid;
}

const avatarPixels = await getAvatarGrid();

function svgShell(width, height, theme, fontCss, extraCss, body) {
  const pal = config.colors[theme];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .card-bg { fill: ${pal.card}; stroke: ${pal.border}; stroke-width: 1.5; }
    .text-main { fill: ${pal.text}; }
    .text-muted { fill: ${pal.muted}; }
    @keyframes popLoop {
      0%, 4% { opacity: 0; transform: scale(0.7); }
      10%, 84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.7); }
    }
    @keyframes fadeLoop {
      0%, 5% { opacity: 0; }
      14%, 84% { opacity: 1; }
      92%, 100% { opacity: 0; }
    }
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: popLoop 12s ease-in-out infinite backwards;
    }
    .fade-el {
      animation: fadeLoop 12s ease-in-out infinite backwards;
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      .sq, .fade-el, * {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16"/>
  ${body}
</svg>`;
}

async function renderHeader(theme) {
  const pal = config.colors[theme];
  const shadesLight = ["#FBF3EC", "#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#B80F15", "#7A080C"];
  const shadesDark = ["#140A0B", "#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E", "#FFB3B5"];
  const shades = theme === "light" ? shadesLight : shadesDark;

  const rects = [];
  const startX = 48;
  const startY = 48;
  const cell = 8;
  const gap = 1.5;

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = avatarPixels[y * 40 + x];
      const normalized = theme === "light" ? (255 - lum) / 255 : (255 - lum) / 255;
      const idx = Math.min(6, Math.max(0, Math.floor(normalized * 7)));
      if (idx === 0) continue;
      const delay = ((x + y) * 0.015).toFixed(2);
      rects.push(
        `<rect class="sq" x="${(startX + x * cell).toFixed(1)}" y="${(startY + y * cell).toFixed(1)}" width="${cell - gap}" height="${cell - gap}" rx="1.5" fill="${shades[idx]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const name = config.headerName.toUpperCase();
  const cols = name.length * 6 - 1;
  const rows = 7;
  const nameStartX = 440;
  const nameStartY = 92;
  const nCell = 21;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const charIdx = Math.floor(c / 6);
      const localC = c % 6;
      let isOn = false;
      if (localC < 5 && name[charIdx]) {
        const glyph = FONT_5X7[name[charIdx]] || FONT_5X7[" "];
        isOn = glyph[r][localC] === "1";
      }
      const xPos = nameStartX + c * nCell;
      const yPos = nameStartY + r * nCell;
      const delay = (0.3 + c * 0.03 + r * 0.02).toFixed(2);
      const fill = isOn ? pal.squares[3] : pal.squares[0];
      rects.push(
        `<rect class="sq" x="${xPos}" y="${yPos}" width="${nCell - 3}" height="${nCell - 3}" rx="3.5" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const body = `
    ${rects.join("\n    ")}
    <text class="text-main fade-el" x="440" y="290" font-size="22" font-weight="700" style="animation-delay:0.8s">${esc(config.role)}</text>
    <text class="text-muted fade-el" x="440" y="330" font-size="16" style="animation-delay:0.95s">${esc(config.location)}  ·  github.com/${esc(config.username)}</text>
  `;
  const fontCss = await buildFontCss(config.role + config.location + config.username);
  return svgShell(1280, 420, theme, fontCss, "", body);
}

async function renderAbout(theme) {
  const pal = config.colors[theme];
  const commits = config.aboutCommits;
  const rows = [];
  const lineH = 44;
  const topY = 78;

  commits.forEach((c, i) => {
    const y = topY + i * lineH;
    const hash = shortHash(c.message + c.date);
    const delay = (0.2 + i * 0.2).toFixed(2);
    const headTag = i === 0 ? ` <tspan fill="${pal.squares[3]}" font-weight="700">(HEAD -&gt; main)</tspan>` : "";
    rows.push(`
      <rect class="sq" x="48" y="${y - 10}" width="12" height="12" rx="3" fill="${i === 0 ? pal.squares[3] : pal.squares[2]}" style="animation-delay:${delay}s"/>
      <text class="fade-el" x="76" y="${y}" font-size="14" style="animation-delay:${delay}s">
        <tspan fill="${pal.squares[3]}" font-weight="700">${hash}</tspan>${headTag}
        <tspan class="text-main"> ${esc(c.message)}</tspan>
        <tspan class="text-muted"> (${esc(c.date)})</tspan>
      </text>
    `);
  });

  const body = `
    <text class="text-muted" x="48" y="40" font-size="14" font-weight="700">$ git log --graph --oneline</text>
    <line class="fade-el" x1="54" y1="74" x2="54" y2="${topY + (commits.length - 1) * lineH}" stroke="${pal.border}" stroke-width="2" style="animation-delay:0.1s"/>
    ${rows.join("\n")}
  `;
  const allText = commits.map((c) => c.message + c.date).join("") + "$ git log --graph --oneline (HEAD -> main)";
  return svgShell(1280, 270, theme, await buildFontCss(allText), "", body);
}

async function renderStack(theme) {
  const pal = config.colors[theme];
  const tools = config.stack;
  const tileW = 148;
  const tileH = 128;
  const gap = 16;
  const startX = 48;
  const startY = 66;
  const tiles = [];

  tools.forEach((tool, i) => {
    const x = startX + i * (tileW + gap);
    const y = startY;
    const delay = (0.15 + i * 0.1).toFixed(2);
    const dPath = getIconPath(tool);
    tiles.push(`
      <g class="sq" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2"/>
        <g transform="translate(${x + tileW / 2 - 20}, ${y + 24}) scale(1.66)">
          <path d="${dPath}" fill="${pal.squares[3]}"/>
        </g>
        <text class="text-main" x="${x + tileW / 2}" y="${y + 104}" text-anchor="middle" font-size="14" font-weight="700">${esc(tool)}</text>
      </g>
    `);
  });

  const body = `
    <text class="text-muted" x="48" y="40" font-size="14" font-weight="700">STACK</text>
    ${tiles.join("\n")}
  `;
  return svgShell(1280, 224, theme, await buildFontCss("STACK" + tools.join("")), "", body);
}

async function renderStats(theme) {
  const pal = config.colors[theme];
  const items = [
    { label: "Commits", val: data.stats.commits },
    { label: "PRs", val: data.stats.prs },
    { label: "Issues", val: data.stats.issues },
    { label: "Stars", val: data.stats.stars },
    { label: "Repos", val: data.stats.repos }
  ];

  const blocks = [];
  const colW = 104;
  const startX = 56;
  const baseY = 258;
  const maxBlocks = 8;

  items.forEach((item, colIdx) => {
    const x = startX + colIdx * colW;
    const count = item.val === 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(item.val + 1) * 3.2)));
    for (let b = 0; b < count; b++) {
      const y = baseY - (b + 1) * 20;
      const delay = (0.15 + colIdx * 0.1 + b * 0.06).toFixed(2);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      blocks.push(
        `<rect class="sq" x="${x}" y="${y}" width="56" height="16" rx="4" fill="${pal.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }
    const labelY = baseY - count * 20 - 10;
    blocks.push(
      `<text class="text-main fade-el" x="${x + 28}" y="${labelY}" text-anchor="middle" font-size="16" font-weight="700" style="animation-delay:0.6s">${item.val}</text>`
    );
    blocks.push(
      `<text class="text-muted" x="${x + 28}" y="286" text-anchor="middle" font-size="13">${item.label}</text>`
    );
  });

  const sampleBadge = usingSampleData
    ? `<text class="text-muted" x="594" y="38" text-anchor="end" font-size="11">Sample data</text>`
    : "";

  const body = `
    <text class="text-muted" x="36" y="38" font-size="14" font-weight="700">GITHUB STATS</text>
    ${sampleBadge}
    ${blocks.join("\n")}
  `;
  return svgShell(630, 320, theme, await buildFontCss("GITHUB STATS Commits PRs Issues Stars Repos Sample data 0123456789"), "", body);
}

async function renderLanguages(theme) {
  const pal = config.colors[theme];
  const langs = data.languages.slice(0, 5);
  let remaining = 100;
  const cells = [];

  langs.forEach((l, idx) => {
    const n = idx === langs.length - 1 ? remaining : Math.max(1, Math.round(l.pct));
    const take = Math.min(remaining, n);
    remaining -= take;
    const color = pal.squares[Math.min(4, Math.max(1, 4 - idx))];
    for (let k = 0; k < take; k++) {
      cells.push({ color, name: l.name });
    }
  });
  while (cells.length < 100) {
    cells.push({ color: pal.squares[0], name: "Other" });
  }

  const grid = [];
  const startX = 36;
  const startY = 66;
  const size = 21;
  cells.slice(0, 100).forEach((c, idx) => {
    const r = Math.floor(idx / 10);
    const col = idx % 10;
    const delay = (0.1 + idx * 0.015).toFixed(2);
    grid.push(
      `<rect class="sq" x="${startX + col * size}" y="${startY + r * size}" width="17" height="17" rx="3" fill="${c.color}" style="animation-delay:${delay}s"/>`
    );
  });

  const legend = langs.map((l, idx) => {
    const y = 94 + idx * 38;
    const color = pal.squares[Math.min(4, Math.max(1, 4 - idx))];
    return `
      <rect x="284" y="${y - 12}" width="14" height="14" rx="3" fill="${color}"/>
      <text class="text-main" x="308" y="${y}" font-size="14" font-weight="700">${esc(l.name)}</text>
      <text class="text-muted" x="594" y="${y}" text-anchor="end" font-size="14">${l.pct.toFixed(1)}%</text>
    `;
  });

  const sampleBadge = usingSampleData
    ? `<text class="text-muted" x="594" y="38" text-anchor="end" font-size="11">Sample data</text>`
    : "";

  const body = `
    <text class="text-muted" x="36" y="38" font-size="14" font-weight="700">LANGUAGES (1% / SQUARE)</text>
    ${sampleBadge}
    ${grid.join("\n")}
    ${legend.join("\n")}
  `;
  const allText = "LANGUAGES (1% / SQUARE) Sample data" + langs.map((l) => l.name).join("");
  return svgShell(630, 320, theme, await buildFontCss(allText), "", body);
}

async function renderStreak(theme) {
  const pal = config.colors[theme];
  const cal = data.calendar;
  const weeks = (cal.weeks || []).slice(-52);
  const startX = 48;
  const startY = 72;
  const step = 15.5;
  const rects = [];

  const longestStart = cal.longestStreak?.start || "";
  const longestEnd = cal.longestStreak?.end || "";

  weeks.forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const c = d.contributionCount || 0;
      const inLongest = longestStart && d.date >= longestStart && d.date <= longestEnd;
      let fill = pal.squares[0];
      if (inLongest) {
        fill = pal.squares[4];
      } else if (c >= 7) {
        fill = pal.squares[3];
      } else if (c >= 3) {
        fill = pal.squares[2];
      } else if (c >= 1) {
        fill = pal.squares[1];
      }
      const delay = inLongest ? (0.8 + wi * 0.02 + di * 0.02).toFixed(2) : (0.1 + wi * 0.01).toFixed(2);
      rects.push(
        `<rect class="sq" x="${(startX + wi * step).toFixed(1)}" y="${startY + di * step}" width="12.5" height="12.5" rx="2.5" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
    });
  });

  const sampleBadge = usingSampleData
    ? `<text class="text-muted" x="1232" y="38" text-anchor="end" font-size="11">Sample data</text>`
    : "";

  const statsX = 890;
  const body = `
    <text class="text-muted" x="48" y="38" font-size="14" font-weight="700">CONTRIBUTIONS &amp; STREAK</text>
    ${sampleBadge}
    ${rects.join("\n")}
    <text class="text-muted" x="${statsX}" y="84" font-size="13">TOTAL CONTRIBUTIONS</text>
    <text class="text-main" x="${statsX}" y="114" font-size="28" font-weight="700">${cal.totalContributions}</text>
    <text class="text-muted" x="${statsX}" y="154" font-size="13">LONGEST STREAK</text>
    <text class="text-main" x="${statsX}" y="184" font-size="28" font-weight="700">${cal.longestStreak.count} days</text>
    <text class="text-muted" x="${statsX}" y="206" font-size="12">${esc(longestStart)} to ${esc(longestEnd)}</text>
    <text class="text-muted" x="${statsX}" y="242" font-size="13">CURRENT STREAK</text>
    <text class="text-main" x="${statsX}" y="272" font-size="28" font-weight="700">${cal.currentStreak.count} days</text>
  `;
  return svgShell(
    1280,
    305,
    theme,
    await buildFontCss("CONTRIBUTIONS & STREAK TOTAL LONGEST CURRENT days to Sample data"),
    "",
    body
  );
}

async function renderProjectsHeading(theme) {
  const body = `<text class="text-muted" x="36" y="42" font-size="15" font-weight="700">FEATURED PROJECTS</text>`;
  return svgShell(1280, 68, theme, await buildFontCss("FEATURED PROJECTS"), "", body);
}

async function renderProjectCard(project, index, theme) {
  const pal = config.colors[theme];
  const descLines = wrapText(project.description, 48).slice(0, 2);
  const tags = project.tags.map((t, i) => {
    const tx = 36 + i * 116;
    return `
      <rect x="${tx}" y="138" width="106" height="26" rx="6" fill="${pal.squares[0]}" stroke="${pal.border}"/>
      <text class="text-muted" x="${tx + 53}" y="155" text-anchor="middle" font-size="12">${esc(t)}</text>
    `;
  });

  const body = `
    <text class="text-main" x="36" y="44" font-size="18" font-weight="700">${esc(project.name)}</text>
    <circle cx="516" cy="39" r="5" fill="${pal.squares[3]}"/>
    <text class="text-muted" x="528" y="44" font-size="13">${esc(project.language)}</text>
    <text class="text-muted" x="36" y="80" font-size="13.5">${esc(descLines[0] || "")}</text>
    <text class="text-muted" x="36" y="102" font-size="13.5">${esc(descLines[1] || "")}</text>
    ${tags.join("\n")}
  `;
  const allText = project.name + project.description + project.language + project.tags.join("");
  return svgShell(630, 190, theme, await buildFontCss(allText), "", body);
}

async function renderLinkButton(link, theme) {
  const pal = config.colors[theme];
  const dPath = getIconPath(link.label);
  const body = `
    <g transform="translate(36, 26) scale(1.3)">
      <path d="${dPath}" fill="${pal.squares[3]}"/>
    </g>
    <text class="text-main" x="88" y="48" font-size="18" font-weight="700">${esc(link.label)}</text>
  `;
  return svgShell(300, 82, theme, await buildFontCss(link.label), "", body);
}

async function renderFooter(theme) {
  const pal = config.colors[theme];
  const squares = [];
  for (let i = 0; i < 24; i++) {
    const delay = (0.2 + i * 0.08).toFixed(2);
    const fill = i < 6 ? pal.squares[1] : i < 14 ? pal.squares[2] : pal.squares[3];
    squares.push(
      `<rect class="sq" x="${290 + i * 24}" y="44" width="18" height="18" rx="3.5" fill="${fill}" style="animation-delay:${delay}s"/>`
    );
  }
  const body = `
    <text class="text-main" x="48" y="59" font-size="15" font-weight="700">$ git push origin main</text>
    ${squares.join("\n")}
    <text class="text-muted fade-el" x="1232" y="59" text-anchor="end" font-size="14" style="animation-delay:2.1s">Everything up-to-date</text>
  `;
  return svgShell(1280, 106, theme, await buildFontCss("$ git push origin main Everything up-to-date"), "", body);
}

const themes = ["light", "dark"];
for (const theme of themes) {
  await fs.writeFile(path.join(cardsDir, `header-${theme}.svg`), await renderHeader(theme));
  await fs.writeFile(path.join(cardsDir, `about-${theme}.svg`), await renderAbout(theme));
  await fs.writeFile(path.join(cardsDir, `stack-${theme}.svg`), await renderStack(theme));
  await fs.writeFile(path.join(cardsDir, `stats-${theme}.svg`), await renderStats(theme));
  await fs.writeFile(path.join(cardsDir, `languages-${theme}.svg`), await renderLanguages(theme));
  await fs.writeFile(path.join(cardsDir, `streak-${theme}.svg`), await renderStreak(theme));
  await fs.writeFile(path.join(cardsDir, `projects-heading-${theme}.svg`), await renderProjectsHeading(theme));
  for (let i = 0; i < config.projects.length; i++) {
    await fs.writeFile(
      path.join(cardsDir, `project-${i}-${theme}.svg`),
      await renderProjectCard(config.projects[i], i, theme)
    );
  }
  for (let i = 0; i < config.links.length; i++) {
    await fs.writeFile(path.join(cardsDir, `link-${i}-${theme}.svg`), await renderLinkButton(config.links[i], theme));
  }
  await fs.writeFile(path.join(cardsDir, `footer-${theme}.svg`), await renderFooter(theme));
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}">
</picture>`;
}

const readme = `<div align="center">

${pictureTag("header", `${config.headerName} - ${config.role}`, "100%")}

${pictureTag("about", "About me git log", "100%")}

${pictureTag("stack", "Tools and analytics stack", "100%")}

${pictureTag("stats", "GitHub stats", "49%")}
${pictureTag("languages", "Top languages", "49%")}

${pictureTag("streak", "Contribution calendar and streak", "100%")}

${pictureTag("projects-heading", "Featured projects", "100%")}

<a href="${config.projects[0].url}">${pictureTag("project-0", config.projects[0].name, "49%")}</a>
<a href="${config.projects[1].url}">${pictureTag("project-1", config.projects[1].name, "49%")}</a>

<a href="${config.projects[2].url}">${pictureTag("project-2", config.projects[2].name, "49%")}</a>
<a href="${config.projects[3].url}">${pictureTag("project-3", config.projects[3].name, "49%")}</a>

<a href="${config.links[0].url}">${pictureTag("link-0", config.links[0].label, "23%")}</a>
<a href="${config.links[1].url}">${pictureTag("link-1", config.links[1].label, "23%")}</a>
<a href="${config.links[2].url}">${pictureTag("link-2", config.links[2].label, "23%")}</a>
<a href="${config.links[3].url}">${pictureTag("link-3", config.links[3].label, "23%")}</a>

${pictureTag("footer", "git push origin main - Everything up-to-date", "100%")}

</div>
`;

await fs.writeFile(path.resolve("README.md"), readme);
console.log("Rendered all light/dark SVG cards to profile/cards/ and updated README.md");
