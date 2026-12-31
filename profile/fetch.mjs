import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

async function graphql(token, query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'huyt39-profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL API error (${res.status}): ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

const OVERVIEW_QUERY = `
query($login: String!, $cursor: String) {
  user(login: $login) {
    login
    createdAt
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    repositories(
      first: 100
      after: $cursor
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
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
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const YEAR_COMMITS_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
    }
  }
}
`;

function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let total = 0;
  let longest = { count: 0, start: null, end: null };
  let runCount = 0;
  let runStart = null;

  for (const day of sorted) {
    total += day.contributionCount;
    if (day.contributionCount > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount >= longest.count) {
        longest = { count: runCount, start: runStart, end: day.date };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  // Current streak: walk backwards from the latest day (allow today to be 0 if yesterday had contributions)
  let current = { count: 0, start: null, end: null };
  if (sorted.length > 0) {
    let idx = sorted.length - 1;
    if (sorted[idx].contributionCount === 0 && idx > 0 && sorted[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    if (sorted[idx].contributionCount > 0) {
      const end = sorted[idx].date;
      let start = end;
      let count = 0;
      while (idx >= 0 && sorted[idx].contributionCount > 0) {
        start = sorted[idx].date;
        count += 1;
        idx -= 1;
      }
      current = { count, start, end };
    }
  }

  return { total, current, longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN is not set — skipping GitHub data fetch (existing data or sample data will be used).');
    return;
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('Missing "username" in profile/config.json');
  }

  console.log(`Fetching GitHub data for @${login}...`);

  let cursor = null;
  let userMeta = null;
  const allRepos = [];

  do {
    const data = await graphql(token, OVERVIEW_QUERY, { login, cursor });
    if (!data.user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }
    if (!userMeta) {
      userMeta = data.user;
    }
    const repos = data.user.repositories;
    allRepos.push(...(repos.nodes || []));
    cursor = repos.pageInfo.hasNextPage ? repos.pageInfo.endCursor : null;
  } while (cursor);

  const createdYear = new Date(userMeta.createdAt).getUTCFullYear();
  const now = new Date();
  const currentYear = now.getUTCFullYear();

  let totalCommits = 0;
  for (let year = createdYear; year <= currentYear; year += 1) {
    const from = `${year}-01-01T00:00:00Z`;
    const to = year === currentYear ? now.toISOString() : `${year}-12-31T23:59:59Z`;
    const yearData = await graphql(token, YEAR_COMMITS_QUERY, { login, from, to });
    const cc = yearData.user?.contributionsCollection;
    if (cc) {
      totalCommits += (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
    }
  }

  const totalStars = allRepos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);
  const langMap = new Map();
  for (const repo of allRepos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const existing = langMap.get(name) || { name, size: 0, color: edge.node.color || '#E1141A' };
      existing.size += edge.size || 0;
      langMap.set(name, existing);
    }
  }

  const totalLangSize = [...langMap.values()].reduce((sum, l) => sum + l.size, 0);
  const languages = [...langMap.values()]
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      size: l.size,
      color: l.color,
      percent: totalLangSize > 0 ? Number(((l.size / totalLangSize) * 100).toFixed(2)) : 0,
    }));

  const calendar = userMeta.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((w) => w.contributionDays);
  const streaks = computeStreaks(days);

  const payload = {
    source: 'github',
    username: login,
    fetchedAt: now.toISOString(),
    stats: {
      commits: totalCommits,
      pullRequests: userMeta.pullRequests.totalCount,
      issues: userMeta.issues.totalCount,
      stars: totalStars,
      repos: userMeta.repositories.totalCount,
      followers: userMeta.followers.totalCount,
    },
    languages,
    streaks,
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
    },
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Saved GitHub data to ${path.relative(ROOT, OUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
