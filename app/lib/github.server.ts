import { isAccountConfigured, siteConfig } from "~/config";

export interface GitHubRepo {
  name: string;
  description: string | null;
  url: string;
  stars: number;
  language: { name: string; color: string | null } | null;
}

interface PinnedReposResponse {
  data?: {
    user: {
      pinnedItems: {
        nodes: Array<{
          name: string;
          description: string | null;
          url: string;
          stargazerCount: number;
          primaryLanguage: GitHubRepo["language"];
        } | null>;
      };
    } | null;
  };
  errors?: Array<{ message: string }>;
}

const PINNED_REPOS_QUERY = `
  query PinnedRepos($login: String!, $limit: Int!) {
    user(login: $login) {
      pinnedItems(first: $limit, types: REPOSITORY) {
        nodes {
          ... on Repository {
            name
            description
            url
            stargazerCount
            primaryLanguage { name color }
          }
        }
      }
    }
  }
`;

let cache: { repos: GitHubRepo[]; expiresAt: number } | null = null;

// Mirrors the repositories pinned on the GitHub profile, so curation happens on GitHub.
export async function fetchPinnedRepos(): Promise<GitHubRepo[]> {
  if (!isAccountConfigured(siteConfig.github.username)) return [];
  if (cache && cache.expiresAt > Date.now()) return cache.repos;

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error("GITHUB_TOKEN is not set; skipping pinned repositories");
    return [];
  }

  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "rusin7-homepage",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        query: PINNED_REPOS_QUERY,
        variables: {
          login: siteConfig.github.username.trim(),
          limit: siteConfig.projects.limit,
        },
      }),
    });

    if (!res.ok) {
      console.error("GitHub API error:", res.status, res.statusText);
      return [];
    }

    const { data, errors }: PinnedReposResponse = await res.json();
    if (errors?.length || !data?.user) {
      console.error("GitHub GraphQL error:", errors);
      return [];
    }

    const repos = data.user.pinnedItems.nodes
      .filter((repo) => repo !== null)
      .map((repo) => ({
        name: repo.name,
        description: repo.description,
        url: repo.url,
        stars: repo.stargazerCount,
        language: repo.primaryLanguage,
      }));
    cache = {
      repos,
      expiresAt: Date.now() + siteConfig.projects.cacheTtlMs,
    };
    return repos;
  } catch (error) {
    console.error("Failed to fetch pinned repositories:", error);
    return [];
  }
}
