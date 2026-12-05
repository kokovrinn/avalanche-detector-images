import { useEffect, useState } from "react";

import type { Copy } from "../lib/i18n";
import { StarIcon } from "./Icons";

interface GitHubStarsProps {
  repository: string;
  copy: Copy;
}

interface GitHubRepository {
  stargazers_count?: number;
}

export function GitHubStars({ repository, copy }: GitHubStarsProps) {
  const [stars, setStars] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`https://api.github.com/repos/${repository}`, {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((response) => (response.ok ? (response.json() as Promise<GitHubRepository>) : null))
      .then((repositoryData) => {
        if (!cancelled && typeof repositoryData?.stargazers_count === "number") {
          setStars(repositoryData.stargazers_count);
        }
      })
      .catch(() => {
        /* A missing star count should never block the demo. */
      });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  // Do not reserve space for a zero counter: it reads as a broken widget.
  if (stars <= 0) return null;

  const href = `https://github.com/${repository}`;
  return (
    <a
      className="github-stars"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${copy.nav.repo}: ${stars} ${copy.nav.stars}`}
      title={`${stars} ${copy.nav.stars} · ${copy.nav.repo}`}
    >
      <StarIcon />
      <span>{stars}</span>
    </a>
  );
}
