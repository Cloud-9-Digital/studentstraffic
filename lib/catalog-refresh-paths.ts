import { PROGRAM_SECTIONS, UNIVERSITY_SECTIONS } from "./university-sections";

// A section has its own HTML and metadata even when it shares an entity data tag.
export function catalogDetailPaths(tags: Iterable<string>, programSlugs: Iterable<string>) {
  const paths = new Set<string>();
  function add(base: string, slug: string, sections: readonly string[]) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return;
    paths.add(base + slug);
    for (const section of sections) paths.add(base + slug + "-" + section);
  }
  for (const slug of programSlugs) add("/", slug, PROGRAM_SECTIONS);
  for (const tag of tags) {
    if (tag.startsWith("university:")) add("/university/", tag.slice(11), UNIVERSITY_SECTIONS);
    if (tag.startsWith("program:")) add("/", tag.slice(8), PROGRAM_SECTIONS);
  }
  return [...paths];
}
