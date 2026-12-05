import { useEffect, useState } from "react";

import { formatCompactNumber, type Copy, type Locale } from "../lib/i18n";
import { GitHubIcon, StarIcon } from "./Icons";

interface GitHubLinkProps {
  repository: string;
  copy: Copy;
  locale: Locale;
}

interface GitHubRepository {
  stargazers_count?: number;
}

export function GitHubLink({ repository, copy, locale }: GitHubLinkProps) {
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
        /* The GitHub button still works if the public API is unavailable. */
      });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const href = `https://github.com/${repository}`;
  const hasStars = stars > 0;
  const countLabel = hasStars ? formatCompactNumber(stars, locale) : copy.nav.star;
  const starWord = stars === 1 ? copy.nav.star : copy.nav.stars;
  const label = hasStars
    ? `${copy.nav.repo}: ${stars} ${starWord}`
    : `${copy.nav.repo}: ${copy.nav.star}`;

  return (
    <a
      className={`github-link ${hasStars ? "has-stars" : ""}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
    >
      <GitHubIcon />
      <span className="github-divider" aria-hidden="true" />
      <StarIcon className="github-star-icon" />
      <span className="github-count">{countLabel}</span>
    </a>
  );
}
