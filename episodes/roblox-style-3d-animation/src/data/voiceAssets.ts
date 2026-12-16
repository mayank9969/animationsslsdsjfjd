const assets = import.meta.glob("../../voice/{hinglish,english,masters}/*.wav", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export function voiceAssetUrl(projectRelativePath: string): string | undefined {
  const normalized = projectRelativePath.replace(/^\//, "");
  return assets[`../../${normalized}`];
}

export function voiceAssetEntries(): Array<{ path: string; url: string }> {
  return Object.entries(assets).map(([key, url]) => ({
    path: key.replace(/^\.\.\/\.\.\//, ""),
    url,
  }));
}
