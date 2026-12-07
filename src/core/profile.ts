// Profile URL is always rebuilt, never taken from the export: hrefs differ between files
// (/<username> for followers, /_u/<username> for following)
export const profileUrl = (username: string): string =>
  `https://www.instagram.com/${encodeURIComponent(username)}`;
