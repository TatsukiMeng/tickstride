import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Console } from "./console";

test("commands read only new output, then stop the same process", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tickstride-"));
  const server = new Console(dir);
  try {
    await expect(server.exec("list")).rejects.toThrow("Server stopped");
    await server.start(
      [
        "sh",
        "-c",
        `echo 'Done (1s)!'
 while read -r cmd; do
   if [ "$cmd" = stop ]; then exit 0; fi
   echo "[Server thread/INFO] $cmd"
 done`,
      ],
      dir,
    );
    await expect(server.exec("one")).resolves.toContain("one");
    const second = await server.exec("two words");
    expect(second).toContain("two words");
    expect(second).not.toContain("one");
    await server.stop();
    expect(server.active()).toBe(false);
  } finally {
    await server.stop();
    rmSync(dir, { recursive: true });
  }
}, 15000);
