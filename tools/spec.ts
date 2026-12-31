import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function createSpec(root: string, area: string, topic: string, title: string) {
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!area || !topic || !slug.test(area) || !slug.test(topic) || !title?.trim())
    throw Error('用法：./dev spec <领域> <主题> "<标题>"');
  const dir = join(root, area);
  await mkdir(dir, { recursive: true });
  let next = 1;
  for (const file of await readdir(dir)) {
    const match = /^(\d+)-.*\.md$/.exec(file);
    if (match) next = Math.max(next, Number(match[1]) + 1);
  }
  const id = String(next).padStart(4, "0");
  const file = join(dir, id + "-" + topic + ".md");
  const sections = ["实际行为", "需求", "方案", "暂缓事项", "验收"];
  await writeFile(
    file,
    ["# " + id + " " + title, ...sections.map((section) => "## " + section)].join("\n\n") + "\n",
    { flag: "wx" },
  );
  return file;
}

if (import.meta.main) {
  const [area, topic, title] = Bun.argv.slice(2);
  createSpec("docs/specs", area, topic, title)
    .then(console.log)
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
