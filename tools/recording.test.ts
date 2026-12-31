import { expect, test } from "bun:test";
import { compare, hotspots, jvmPid, metrics } from "./recording";

test("未录制的事件没有耗时或速率", () => {
  const empty = { counts: {} };
  expect(metrics(empty)["平滑 Tick 采样均值 (ms)"]).toBeNull();
  expect(metrics(empty)["分配采样估算 (MiB/s)"]).toBeNull();
  expect(compare(empty, empty)).toContain("无样本 | 无样本 | —");
});
test("平滑 Tick 取周期均值，跨线程等待允许重叠", () => {
  const counts = {
    spanMs: 2000,
    "minecraft.ServerTickTime": 2,
    tickNs: 5000000,
    "jdk.ThreadPark": 4,
    "jdk.ThreadPark.ns": 3000000000,
    allocationBytes: 1048576,
  };
  const result = metrics({ counts });
  expect(result["平滑 Tick 采样均值 (ms)"]).toBe(2.5);
  expect(result["线程停放累计 (ms/s)"]).toBe(1500);
  expect(result["分配采样估算 (MiB/s)"]).toBe(0.5);
});
test("执行热点按样本数降序排列", () => {
  expect(hotspots({ counts: { "hot:a": 2, "hot:b": 5 } })).toContain("5 · b\n- 2 · a");
});
test("诊断命令拒绝全选和进程名匹配", async () => {
  for (const pid of ["0", "-1", "java", ""]) await expect(jvmPid(pid)).rejects.toThrow("PID");
  expect(await jvmPid("1234")).toBe("1234");
});
