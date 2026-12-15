import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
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
  const uniqueChars = Array.from(
    new Set((textSample + " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-_()[]/$->·").split(""))
  ).join("");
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
  powerbi: "M4 13h3v7H4v-7zm6-5h3v12h-3V8zm6-4h3v16h-3V4z",
  tableau: "M11 2h2v4h4v2h-4v4h-2V8H7V6h4V2zm-6 9h1.5v2.5H9V15H6.5v2.5H5V15H2.5v-1.5H5V11zm12 0h1.5v2.5H21V15h-2.5v2.5H17V15h-2.5v-1.5H17V11zm-6 4h2v3h3v2h-3v3h-2v-3H8v-2h3v-3z",
  sas: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zm4 3v2h4v2H8v2h6a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4V9h6V7H8v2z",
  knime: "M12 2L3 7v10l9 5 9-5V7l-9-5zm0 2.3L18.5 8 12 11.7 5.5 8 12 4.3zM5 9.8l6 3.4v6.5l-6-3.4V9.8zm8 9.9v-6.5l6-3.4v6.5l-6 3.4z",
  spss: "M4 18h16v2H4v-2zm2-4h3v3H6v-3zm4-4h3v7h-3v-7zm4-5h3v12h-3V5zm3.5-2l2.5 2.5-1.4 1.4-2.5-2.5L17.5 3z",
  email: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v.4l8 5.2 8-5.2V7H4zm16 10V9.8l-7.45 4.84a1 1 0 0 1-1.1 0L4 9.8V17h16z",
  linkedin: "M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"
};

function getIconPath(name) {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const map = {
    python: "siPython",
    r: "siR",
    looker: "siLooker",
    jupyter: "siJupyter",
    googleanalytics: "siGoogleanalytics",
    cloudflare: "siCloudflare",
    wordpress: "siWordpress",
    canva: "siCanva",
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
    @keyframes sqShimmer {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.72; transform: scale(0.92); }
    }
    @keyframes dotPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.55; transform: scale(0.85); }
    }
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqShimmer 4.5s ease-in-out infinite;
    }
    .pulse-dot {
      transform-box: fill-box;
      transform-origin: center;
      animation: dotPulse 3s ease-in-out infinite;
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      .sq, .pulse-dot, * {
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
  const name = config.headerName.toUpperCase();
  const cols = name.length * 6 - 1;
  const rows = 7;
  const padCols = 4;
  const totalCols = cols + padCols * 2;
  const totalRows = rows + 2;
  const cell = 24;
  const gridW = totalCols * cell;
  const startX = Math.round((1280 - gridW) / 2);
  const startY = 42;

  const rects = [];
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      let isOn = false;
      const lr = r - 1;
      const lc = c - padCols;
      if (lr >= 0 && lr < rows && lc >= 0 && lc < cols) {
        const charIdx = Math.floor(lc / 6);
        const localC = lc % 6;
        if (localC < 5 && name[charIdx]) {
          const glyph = FONT_5X7[name[charIdx]] || FONT_5X7[" "];
          isOn = glyph[lr][localC] === "1";
        }
      }
      const xPos = startX + c * cell;
      const yPos = startY + r * cell;
      const delay = (c * 0.07 + r * 0.04).toFixed(2);
      const seed = (r * 37 + c * 13) % 7;
      const fill = isOn
        ? pal.squares[3]
        : seed === 0
          ? pal.squares[1]
          : pal.squares[0];
      rects.push(
        `<rect class="sq" x="${xPos}" y="${yPos}" width="${cell - 4}" height="${cell - 4}" rx="4" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const pills = (config.highlights || []).map((label, i) => {
    const pw = 200;
    const gap = 16;
    const totalW = config.highlights.length * pw + (config.highlights.length - 1) * gap;
    const px = Math.round((1280 - totalW) / 2 + i * (pw + gap));
    return `
      <rect x="${px}" y="346" width="${pw}" height="32" rx="8" fill="${pal.squares[0]}" stroke="${pal.border}"/>
      <text class="text-main" x="${px + pw / 2}" y="367" text-anchor="middle" font-size="13" font-weight="700">${esc(label)}</text>
    `;
  });

  const subtitle = `${config.location}  ·  ${config.website}  ·  ORCID: ${config.orcid}`;
  const body = `
    ${rects.join("\n    ")}
    <text class="text-main" x="640" y="294" text-anchor="middle" font-size="22" font-weight="700">${esc(config.role)}</text>
    <text class="text-muted" x="640" y="324" text-anchor="middle" font-size="15">${esc(subtitle)}</text>
    ${pills.join("\n    ")}
  `;
  const allText = config.role + subtitle + (config.highlights || []).join("");
  return svgShell(1280, 404, theme, await buildFontCss(allText), "", body);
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
    const delay = (i * 0.35).toFixed(2);
    const headTag = i === 0 ? ` <tspan fill="${pal.squares[3]}" font-weight="700">(HEAD -&gt; main)</tspan>` : "";
    rows.push(`
      <rect class="pulse-dot" x="48" y="${y - 10}" width="12" height="12" rx="3" fill="${i === 0 ? pal.squares[3] : pal.squares[2]}" style="animation-delay:${delay}s"/>
      <text x="76" y="${y}" font-size="14">
        <tspan fill="${pal.squares[3]}" font-weight="700">${hash}</tspan>${headTag}
        <tspan class="text-main"> ${esc(c.message)}</tspan>
        <tspan class="text-muted"> (${esc(c.date)})</tspan>
      </text>
    `);
  });

  const body = `
    <text class="text-muted" x="48" y="40" font-size="14" font-weight="700">$ git log --graph --oneline</text>
    <line x1="54" y1="74" x2="54" y2="${topY + (commits.length - 1) * lineH}" stroke="${pal.border}" stroke-width="2"/>
    ${rows.join("\n")}
  `;
  const allText = commits.map((c) => c.message + c.date).join("") + "$ git log --graph --oneline (HEAD -> main)";
  return svgShell(1280, 270, theme, await buildFontCss(allText), "", body);
}

async function renderStack(theme) {
  const pal = config.colors[theme];
  const tools = config.stack;
  const cols = 8;
  const tileW = 134;
  const tileH = 112;
  const gapX = 16;
  const gapY = 16;
  const startX = 48;
  const startY = 64;
  const tiles = [];

  tools.forEach((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (col * 0.15 + row * 0.25).toFixed(2);
    const dPath = getIconPath(tool);
    tiles.push(`
      <g>
        <rect class="sq" x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2" style="animation-delay:${delay}s"/>
        <g transform="translate(${x + tileW / 2 - 18}, ${y + 20}) scale(1.5)">
          <path d="${dPath}" fill="${pal.squares[3]}"/>
        </g>
        <text class="text-main" x="${x + tileW / 2}" y="${y + 88}" text-anchor="middle" font-size="12" font-weight="700">${esc(tool)}</text>
      </g>
    `);
  });

  const totalRows = Math.ceil(tools.length / cols);
  const height = startY + totalRows * tileH + (totalRows - 1) * gapY + 28;
  const body = `
    <text class="text-muted" x="48" y="40" font-size="14" font-weight="700">STACK &amp; TOOLS</text>
    ${tiles.join("\n")}
  `;
  return svgShell(1280, height, theme, await buildFontCss("STACK & TOOLS" + tools.join("")), "", body);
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
      const delay = (colIdx * 0.2 + b * 0.1).toFixed(2);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      blocks.push(
        `<rect class="sq" x="${x}" y="${y}" width="56" height="16" rx="4" fill="${pal.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }
    const labelY = baseY - count * 20 - 10;
    blocks.push(
      `<text class="text-main" x="${x + 28}" y="${labelY}" text-anchor="middle" font-size="16" font-weight="700">${item.val}</text>`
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
    const delay = ((r + col) * 0.12).toFixed(2);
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
      const delay = (wi * 0.05 + di * 0.05).toFixed(2);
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
    <circle class="pulse-dot" cx="516" cy="39" r="5" fill="${pal.squares[3]}"/>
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
    const delay = (i * 0.12).toFixed(2);
    const fill = i < 6 ? pal.squares[1] : i < 14 ? pal.squares[2] : pal.squares[3];
    squares.push(
      `<rect class="sq" x="${290 + i * 24}" y="44" width="18" height="18" rx="3.5" fill="${fill}" style="animation-delay:${delay}s"/>`
    );
  }
  const body = `
    <text class="text-main" x="48" y="59" font-size="15" font-weight="700">$ git push origin main</text>
    ${squares.join("\n")}
    <text class="text-muted" x="1232" y="59" text-anchor="end" font-size="14">Everything up-to-date</text>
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
