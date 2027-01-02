import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import jdk.jfr.consumer.RecordedEvent;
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

    static final class Placement {
        final boolean structure;
        int calls, success;
        long time, draws, falseTime;

        Placement(String kind) {
            structure = kind.equals("structure");
        }

        void add(RecordedEvent event, long duration) {
            calls++;
            time += duration;
            if (event.getBoolean("success")) success++;
            else falseTime += duration;
            int n = event.getInt("draws");
            if (n < 0) draws = -1;
            else if (draws >= 0) draws += n;
        }
    }

    private static void reportPlacements(
            String name, Map<String, Placement> groups, int limit, boolean detail) {
        if (groups.isEmpty()) return;
        System.out.printf("%n| %s | 调用 | 返回真 | 随机抽取 | 累计 ms |%s%n", name, detail ? " 返回假 ms |" : "");
        System.out.println("| --- | ---: | ---: | ---: | ---: |" + (detail ? " ---: |" : ""));
        groups.entrySet().stream().sorted(Comparator.comparingLong(e -> -e.getValue().time))
                .limit(limit).forEach(e -> {
                    Placement p = e.getValue();
                    System.out.printf(Locale.ROOT, "| %s | %d | %s | %s | %.3f |", e.getKey(), p.calls,
                            p.structure ? "—" : p.success, p.draws < 0 ? "—" : p.draws, p.time / 1e6);
                    if (detail) {
                        if (p.structure) System.out.print(" — |");
                        else System.out.printf(Locale.ROOT, " %.3f |", p.falseTime / 1e6);
                    }
                    System.out.println();
                });
    }

    private static String placements(Path dir, String kind) throws Exception {
        Path file = dir.resolve("generation.jfr");
        if (!Files.isRegularFile(file)) return "缺少 generation.jfr，请指定 --detail 诊断目录";
        var kinds = new TreeSet<String>();
        Map<String, Placement> namespaces = new TreeMap<>(), ids = new TreeMap<>();
        var total = new Placement(kind);
        try (var recording = new RecordingFile(file)) {
            while (recording.hasMoreEvents()) {
                var event = recording.readEvent();
                if (!event.getEventType().getName().equals("tickstride.Placement")) continue;
                String type = event.getString("kind");
                kinds.add(type);
                if (!kind.equals(type)) continue;
                String id = event.getString("id");
                int colon = id.indexOf(':');
                String namespace = colon < 0 ? "未注册" : id.substring(0, colon);
                long duration = event.getDuration().toNanos();
                total.add(event, duration);
                namespaces.computeIfAbsent(namespace, k -> new Placement(kind)).add(event, duration);
                ids.computeIfAbsent(id, k -> new Placement(kind)).add(event, duration);
            }
        }
        if (kinds.isEmpty()) return "没有放置事件，请选择带 --detail 的录制";
        if (ids.isEmpty()) return "未命中 " + kind + "，可查类型有 " + String.join("、", kinds);
        System.out.printf("%n## %s · %s%n", dir.getFileName(), kind);
        reportPlacements("顶层类型", Map.of(kind, total), 1, true);
        reportPlacements("命名空间", namespaces, namespaces.size(), true);
        reportPlacements("注册名", ids, ids.size(), true);
        return null;
    }

    private static void query(int index, RecordedEvent event) {
        System.out.println(index + "\tquery\t" + event.getStartTime() + "\t" + event.getThread().getJavaThreadId()
                + "\t" + event.getString("kind") + "\t" + event.getInt("x") + "\t" + event.getInt("z")
                + "\t" + event.getDuration().toNanos() + "\t" + event.getInt("surfaces"));
    }

    private static void structures(Path file) throws Exception {
        try (var recording = new RecordingFile(file)) {
            while (recording.hasMoreEvents()) {
                var event = recording.readEvent();
                String name = event.getEventType().getName();
                if (name.equals("tickstride.TerrainQuery")) {
                    query(0, event);
                    continue;
                }
                String fields;
                switch (name) {
                    case "tickstride.Placement" -> {
                        if (!event.getString("kind").equals("structure")) continue;
                        fields = "placement\t" + event.getDuration().toNanos();
                    }
                    case "tickstride.StructureAttempt" -> fields = "attempt\t" + event.getDuration().toNanos()
                            + "\t" + event.getBoolean("success") + "\t" + event.getInt("pieces");
                    case "tickstride.StructureStep" -> fields = "step\t" + event.getString("phase")
                            + "\t" + event.getString("method") + "\t" + event.getInt("calls")
                            + "\t" + event.getLong("selfNs") + "\t" + event.getLong("totalNs");
                    default -> { continue; }
                }
                System.out.println(event.getInt("x") + "\t" + event.getInt("z") + "\t" + event.getString("id") + "\t" + fields);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        if (args[0].equals("structures")) {
            structures(Path.of(args[1]));
            return;
        }
        if (args[0].equals("placements")) {
            for (int i = 2; i < args.length; i++) {
                String error = placements(Path.of(args[i]), args[1]);
                if (error != null) {
                    System.err.println(args[i] + " " + error);
                    System.exit(1);
                }
            }
            return;
        }
        if (args[0].equals("--tsv")) {
            var areas = new ArrayList<Origin>();
            for (String pair : args[1].split(";")) {
                String[] coords = pair.split(",");
                areas.add(new Origin(Integer.parseInt(coords[0]), Integer.parseInt(coords[1])));
            }
            for (int i = 2; i < args.length; i++) summarize(Path.of(args[i]), i - 2, areas);
        } else summarize(Path.of(args[0]), -1, List.of());
    }

    // 中心 6×6，最远的结构起点依赖向外延伸 13 圈。四处测区互不相交。
    record Origin(int x, int z) {
        boolean contains(int cx, int cz) {
            return cx >= x - 13 && cx < x + 19 && cz >= z - 13 && cz < z + 19;
        }
    }

    private static void recordArea(List<Origin> areas, List<Map<String, List<Interval>>> byArea,
            int x, int z, String label, Interval interval) {
        for (int i = 0; i < areas.size(); i++) {
            if (areas.get(i).contains(x, z)) {
                byArea.get(i).computeIfAbsent(label, k -> new ArrayList<>()).add(interval);
                return;
            }
        }
    }

    private static void summarize(Path path, int index, List<Origin> areas) throws Exception {
        List<Map<String, List<Interval>>> byArea = new ArrayList<>();
        for (var area : areas) byArea.add(new TreeMap<>());
        Map<String, List<Long>> samples = new TreeMap<>();
        Map<String, List<Interval>> stages = new TreeMap<>();
        Map<String, Placement> kinds = new TreeMap<>(), ids = new TreeMap<>();
        List<Interval> decoration = new ArrayList<>();
        long cells = 0;
        List<Interval> fills = new ArrayList<>();
        List<Interval> waits = new ArrayList<>();
        try (var recording = new RecordingFile(path)) {
            while (recording.hasMoreEvents()) {
                var event = recording.readEvent();
                long start = Duration.between(Instant.EPOCH, event.getStartTime()).toNanos();
                long duration = event.getDuration().toNanos();
                switch (event.getEventType().getName()) {
                    case "tickstride.TerrainQuery" -> {
                        if (index >= 0) query(index, event);
                    }
                    case "tickstride.Decoration" -> decoration.add(new Interval(start, start + duration));
                    case "tickstride.Placement" -> {
                        String kind = event.getString("kind");
                        if (index >= 0) {
                            if (kind.equals("structure")) {
                                recordArea(areas, byArea, event.getInt("x"), event.getInt("z"),
                                        "structure", new Interval(start, start + duration));
                            }
                            continue;
                        }
                        String id = event.getString("id");
                        kinds.computeIfAbsent(kind, Placement::new).add(event, duration);
                        String label = kind.equals("structure") ? "structure/" + id : id;
                        ids.computeIfAbsent(label, k -> new Placement(kind)).add(event, duration);
                    }
                    case "tickstride.Fill" -> {
                        long slices = event.getLong("slicesNs"), density = event.getLong("cellsNs");
                        cells += event.getInt("cells");
                        samples.computeIfAbsent("切片采样", k -> new ArrayList<>()).add(slices);
                        samples.computeIfAbsent("单元缓存", k -> new ArrayList<>()).add(density);
                        samples.computeIfAbsent("填充循环其余工作", k -> new ArrayList<>()).add(duration - slices - density);
                    }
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
                        // 预热区域始于 10000，两组测量区域的结构依赖都在 10040 以东。
                        int x = event.getInt("chunkPosX");
                        if (x < 10040) continue;
                        int z = event.getInt("chunkPosZ");
                        String status = event.getString("status");
                        samples.computeIfAbsent(status, k -> new ArrayList<>()).add(duration);
                        var interval = new Interval(start, start + duration);
                        stages.computeIfAbsent(status, k -> new ArrayList<>()).add(interval);
                        if (index >= 0) recordArea(areas, byArea, x, z, status, interval);
                    }
                }
            }
        }
        if (index >= 0) {
            if (!decoration.isEmpty()) {
                // 装饰探针已开启时，没调用 placeInChunk 的区域记为零。
                for (int i = 0; i < byArea.size(); i++) {
                    var jobs = byArea.get(i).getOrDefault("structure", List.of());
                    System.out.printf(Locale.ROOT, "%d\tstructure\t%d\t%d\t%d%n",
                            index, i, jobs.size(), concurrency(jobs).covered);
                }
            }
            if (!fills.isEmpty()) stages.put("后台填充执行", fills);
            samples.forEach((label, times) -> {
                times.sort(null);
                var intervals = stages.get(label);
                // 队列只记录持续时间，无法还原时段的指标留空。
                var span = intervals == null ? null : concurrency(intervals);
                long sum = times.stream().mapToLong(Long::longValue).sum();
                System.out.printf(Locale.ROOT, "%d\t%s\t%d\t%d\t%d\t%d\t%d\t%s\t%s",
                        index, label, times.size(), percentile(times, 50), percentile(times, 95),
                        times.get(times.size() - 1), sum, span == null ? "" : span.covered,
                        span == null ? "" : span.peak);
                for (var area : byArea) {
                    var jobs = area.get(label);
                    if (jobs != null) System.out.print("\t" + concurrency(jobs).covered);
                    else if (label.startsWith("minecraft:")) System.out.print("\t");
                }
                System.out.println();
            });
            return;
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
        if (!decoration.isEmpty()) {
            reportStage("实际装饰", decoration);
            System.out.printf("%n装饰区块 %d 个，选取噪声单元 %d 次。%n", decoration.size(), cells);
            reportPlacements("顶层类型", kinds, kinds.size(), false);
            reportPlacements("累计耗时前 20 个注册名", ids, 20, false);
        }
        if (waits.isEmpty()) {
            System.out.println("\n释放回调探针未命中");
            return;
        }
        long total = waits.stream().mapToLong(w -> w.end - w.start).sum();
        System.out.printf(Locale.ROOT, "%n释放回调累计等待 %.3f ms，各阶段与等待区间的重叠如下。%n%n", total / 1e6);
        stages.forEach((label, jobs) -> System.out.printf(Locale.ROOT, "- %s %.3f ms%n", label, overlap(waits, jobs) / 1e6));
    }
}
