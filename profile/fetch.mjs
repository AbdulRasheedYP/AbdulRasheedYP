import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const USER_OVERVIEW_QUERY = `
  query UserProfileOverview($login: String!, $after: String) {
    user(login: $login) {
      login
      name
      followers {
        totalCount
      }
      pullRequests {
        totalCount
      }
      issues {
        totalCount
      }
      contributionsCollection {
        contributionYears
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
              weekday
            }
          }
        }
      }
      repositories(
        first: 100
        after: $after
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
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
    }
  }
`;

const YEAR_COMMITS_QUERY = `
  query YearCommitContributions($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
      }
    }
  }
`;

/**
 * Execute a GitHub GraphQL query with bearer authentication.
 */
async function graphqlRequest(token, query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-generator'
    },
    body: JSON.stringify({ query, variables })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

/**
 * Sum all public commit contributions across the user's active GitHub years.
 */
async function fetchAllTimeCommits(token, login, years, fallbackTotal) {
  if (!Array.isArray(years) || years.length === 0) {
    return fallbackTotal ?? 0;
  }

  let total = 0;
  for (const year of years) {
    const from = `${year}-01-01T00:00:00Z`;
    const to = `${year}-12-31T23:59:59Z`;
    const data = await graphqlRequest(token, YEAR_COMMITS_QUERY, { login, from, to });
    total += data?.user?.contributionsCollection?.totalCommitContributions ?? 0;
  }
  return total;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN set; skipping GitHub API fetch (exiting cleanly).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('Missing "username" in profile/config.json');
  }

  console.log(`Fetching GitHub data for "${login}" via GraphQL...`);

  const firstPage = await graphqlRequest(token, USER_OVERVIEW_QUERY, { login, after: null });
  const user = firstPage?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const allRepos = [...(user.repositories?.nodes ?? [])];
  let pageInfo = user.repositories?.pageInfo;
  while (pageInfo?.hasNextPage) {
    const nextPage = await graphqlRequest(token, USER_OVERVIEW_QUERY, {
      login,
      after: pageInfo.endCursor
    });
    const nextRepos = nextPage?.user?.repositories;
    if (!nextRepos) break;
    allRepos.push(...(nextRepos.nodes ?? []));
    pageInfo = nextRepos.pageInfo;
  }

  let totalStars = 0;
  const languageMap = new Map();

  for (const repo of allRepos) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const langName = edge.node?.name;
      if (!langName) continue;
      const existing = languageMap.get(langName) ?? {
        name: langName,
        color: edge.node.color || '#888888',
        size: 0
      };
      existing.size += edge.size ?? 0;
      languageMap.set(langName, existing);
    }
  }

  const totalLangBytes = Array.from(languageMap.values()).reduce((sum, l) => sum + l.size, 0);
  const languages = Array.from(languageMap.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      ...l,
      percentage: totalLangBytes > 0 ? Number(((l.size / totalLangBytes) * 100).toFixed(2)) : 0
    }));

  const commits = await fetchAllTimeCommits(
    token,
    login,
    user.contributionsCollection?.contributionYears,
    user.contributionsCollection?.totalCommitContributions
  );

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits,
      pullRequests: user.pullRequests?.totalCount ?? 0,
      issues: user.issues?.totalCount ?? 0,
      stars: totalStars,
      repos: user.repositories?.totalCount ?? allRepos.length,
      followers: user.followers?.totalCount ?? 0
    },
    languages,
    calendar: user.contributionsCollection?.contributionCalendar ?? {
      totalContributions: 0,
      weeks: []
    }
  };

  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`Saved GitHub data to ${path.relative(ROOT_DIR, DATA_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
