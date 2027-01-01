import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import jdk.jfr.consumer.RecordingFile;

// 在服务器退出后读取 JFR。按等待者累计重叠，同一等待内只计一次。
class WorldgenSummary {
    record Interval(long start, long end) {}

    static long overlap(List<Interval> waits, List<Interval> jobs) {
        jobs.sort(Comparator.comparingLong(Interval::start));
        long sum = 0;
        for (var wait : waits) {
            long cursor = wait.start;
            for (var job : jobs) {
                if (job.start >= wait.end) break;
                long end = Math.min(wait.end, job.end);
                sum += Math.max(0, end - Math.max(cursor, job.start));
                cursor = Math.max(cursor, end);
            }
        }
        return sum;
    }

    record Concurrency(long sum, long covered, int peak) {}

    static Concurrency concurrency(List<Interval> jobs) {
        // 合并同时发生的起止事件，相邻任务在交接时刻只计一份并发。
        var changes = new TreeMap<Long, Integer>();
        for (var job : jobs) {
            changes.merge(job.start, 1, Integer::sum);
            changes.merge(job.end, -1, Integer::sum);
        }
        int active = 0, peak = 0;
        long last = 0, covered = 0, sum = 0;
        for (var change : changes.entrySet()) {
            long now = change.getKey();
            if (active > 0) {
                covered += now - last;
                sum += (now - last) * active;
            }
            active += change.getValue();
            peak = Math.max(peak, active);
            last = now;
        }
        return new Concurrency(sum, covered, peak);
    }

    static long percentile(List<Long> sorted, int rank) {
        return sorted.get((sorted.size() * rank + 99) / 100 - 1);
    }

    private static void reportStage(String label, List<Interval> jobs) {
        if (jobs == null) return;
        var result = concurrency(jobs);
        System.out.printf(Locale.ROOT, "%n%s事件累计 %.3f ms，覆盖 %.3f ms，峰值并发 %d。%n",
                label, result.sum / 1e6, result.covered / 1e6, result.peak);
    }

    public static void main(String[] args) throws Exception {
        Map<String, List<Long>> samples = new TreeMap<>();
        Map<String, List<Interval>> stages = new TreeMap<>();
        List<Interval> fills = new ArrayList<>();
        List<Interval> waits = new ArrayList<>();
        try (var recording = new RecordingFile(Path.of(args[0]))) {
            while (recording.hasMoreEvents()) {
                var event = recording.readEvent();
                long start = Duration.between(Instant.EPOCH, event.getStartTime()).toNanos();
                long duration = event.getDuration().toNanos();
                switch (event.getEventType().getName()) {
                    case "tickstride.StageQueue" -> {
                        String label = event.getBoolean("carving") ? "雕刻排队" : "地表排队";
                        samples.computeIfAbsent(label, k -> new ArrayList<>()).add(duration);
                    }
                    case "tickstride.NoiseTask" -> {
                        boolean release = event.getBoolean("release");
                        long queue = event.getLong("queueNs");
                        String label = release ? "释放" : "后台填充";
                        samples.computeIfAbsent(label + "排队", k -> new ArrayList<>()).add(queue);
                        samples.computeIfAbsent(label + "执行", k -> new ArrayList<>()).add(duration - queue);
                        if (release) waits.add(new Interval(start, start + queue));
                        else fills.add(new Interval(start + queue, start + duration));
                    }
                    case "minecraft.ChunkGeneration" -> {
                        // 第一批中心从 10000 开始，相邻批次间隔 80，半径小于 40。
                        if (event.getInt("chunkPosX") < 10040) continue;
                        String status = event.getString("status");
                        samples.computeIfAbsent(status, k -> new ArrayList<>()).add(duration);
                        stages.computeIfAbsent(status, k -> new ArrayList<>()).add(new Interval(start, start + duration));
                    }
                }
            }
        }
        System.out.println("| 阶段 | 样本 | P50 ms | P95 ms | 最大 ms |");
        System.out.println("| --- | ---: | ---: | ---: | ---: |");
        samples.forEach((label, times) -> {
            times.sort(null);
            System.out.printf(Locale.ROOT, "| %s | %d | %.4f | %.4f | %.4f |%n", label, times.size(),
                    percentile(times, 50) / 1e6, percentile(times, 95) / 1e6, times.get(times.size() - 1) / 1e6);
        });
        if (!fills.isEmpty()) reportStage("后台填充", fills);
        reportStage("地表", stages.get("minecraft:surface"));
        reportStage("特征", stages.get("minecraft:features"));
        reportStage("雕刻", stages.get("minecraft:carvers"));
        if (waits.isEmpty()) {
            System.out.println("\n释放回调探针未命中");
            return;
        }
        long total = waits.stream().mapToLong(w -> w.end - w.start).sum();
        System.out.printf(Locale.ROOT, "%n释放回调累计等待 %.3f ms，各阶段与等待区间的重叠如下。%n%n", total / 1e6);
        stages.forEach((label, jobs) -> System.out.printf(Locale.ROOT, "- %s %.3f ms%n", label, overlap(waits, jobs) / 1e6));
    }
}
