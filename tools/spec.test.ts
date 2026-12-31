import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSpec } from "./spec";

test("各领域独立取号，删除中间文件不影响后续编号", async () => {
  const root = await mkdtemp(join(tmpdir(), "tickstride-"));
  try {
    const first = await createSpec(root, "testing", "server", "独立实例");
    expect(first).toEndWith("testing/0001-server.md");
    expect(await createSpec(root, "profiling", "jfr", "采样")).toEndWith("profiling/0001-jfr.md");
    await createSpec(root, "testing", "pack", "整合包");
    await rm(first);
    const file = await createSpec(root, "testing", "reload", "重载");
    expect(file).toEndWith("testing/0003-reload.md");
    expect(await Bun.file(file).text()).toContain("# 0003 重载\n\n## 实际行为");
  } finally {
    await rm(root, { recursive: true });
  }
});
