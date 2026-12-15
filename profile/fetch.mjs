import fs from "node:fs/promises";
import path from "node:path";

const configPath = path.resolve("profile/config.json");
const dataDir = path.resolve("profile/data");
const outPath = path.join(dataDir, "github.json");

const config = JSON.parse(await fs.readFile(configPath, "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GITHUB_TOKEN found. Skipping live fetch; render.mjs will use sample data.");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    avatarUrl(size: 400)
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": `${config.username}-profile-generator`
  },
  body: JSON.stringify({ query, variables: { login: config.username } })
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
}

const payload = await res.json();
if (payload.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
}

const user = payload.data?.user;
if (!user) {
  throw new Error(`User ${config.username} not found`);
}

const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const prev = langMap.get(edge.node.name) || { name: edge.node.name, color: edge.node.color || "#E1141A", size: 0 };
    prev.size += edge.size;
    langMap.set(edge.node.name, prev);
  }
}

const totalLangSize = Array.from(langMap.values()).reduce((s, l) => s + l.size, 0);
const languages = Array.from(langMap.values())
  .sort((a, b) => b.size - a.size)
  .map((l) => ({
    name: l.name,
    color: l.color,
    size: l.size,
    pct: totalLangSize > 0 ? (l.size / totalLangSize) * 100 : 0
  }));

const weeks = user.contributionsCollection.contributionCalendar.weeks || [];
const days = weeks.flatMap((w) => w.contributionDays || []);

let longestStreak = 0;
let longestStart = "";
let longestEnd = "";
let tempStreak = 0;
let tempStart = "";

for (const d of days) {
  if (d.contributionCount > 0) {
    if (tempStreak === 0) tempStart = d.date;
    tempStreak++;
    if (tempStreak > longestStreak) {
      longestStreak = tempStreak;
      longestStart = tempStart;
      longestEnd = d.date;
    }
  } else {
    tempStreak = 0;
  }
}

let currentStreak = 0;
let currentStart = "";
let currentEnd = "";
for (let i = days.length - 1; i >= 0; i--) {
  const d = days[i];
  if (i === days.length - 1 && d.contributionCount === 0) {
    continue;
  }
  if (d.contributionCount > 0) {
    if (currentStreak === 0) currentEnd = d.date;
    currentStart = d.date;
    currentStreak++;
  } else {
    break;
  }
}

const output = {
  fetchedAt: new Date().toISOString(),
  avatarUrl: user.avatarUrl,
  stats: {
    commits:
      user.contributionsCollection.totalCommitContributions +
      user.contributionsCollection.restrictedContributionsCount,
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  calendar: {
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    weeks,
    longestStreak: {
      count: longestStreak,
      start: longestStart,
      end: longestEnd
    },
    currentStreak: {
      count: currentStreak,
      start: currentStart,
      end: currentEnd
    }
  },
  languages
};

await fs.mkdir(dataDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(output, null, 2));

if (user.avatarUrl) {
  try {
    const imgRes = await fetch(user.avatarUrl);
    if (imgRes.ok) {
      const buf = Buffer.from(await imgRes.arrayBuffer());
      await fs.writeFile(path.join(dataDir, "avatar.png"), buf);
    }
  } catch (err) {
    console.warn("Could not download avatarUrl:", err.message);
  }
}

console.log(`Saved GitHub data for ${config.username} to profile/data/github.json`);
