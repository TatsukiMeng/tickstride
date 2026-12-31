import java.nio.file.Path;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordedThread;
import jdk.jfr.consumer.RecordingFile;

// 只向工具进程传聚合数据。不要输出 JVM 启动参数或系统属性。
class RecordingSummary {
    private final Map<String, Long> totals = new HashMap<>();
    private Instant first = Instant.MAX;
    private Instant last = Instant.MIN;

    private void add(String key, long value) {
        totals.merge(key, value, Long::sum);
    }

    private static String threadName(RecordedThread thread) {
        return thread == null ? "未知线程" : thread.getJavaName();
    }

    private void sample(RecordedEvent event) {
        var thread = threadName(event.getThread("sampledThread"));
        add("thread:" + thread, 1);
        var stack = event.getStackTrace();
        if (stack == null || stack.getFrames().isEmpty()) return;
        var method = stack.getFrames().get(0).getMethod();
        var key = method.getType().getName() + "." + method.getName();
        add("hot:" + key, 1);
        if ("Server thread".equals(thread)) add("main:" + key, 1);
    }

    private void accept(RecordedEvent event) {
        // ActiveRecording 等元数据可能沿用更早的时间戳，只用本次 JVM 快照确定起点。
        if (event.getEventType().getName().equals("jdk.JVMInformation")
                && event.getStartTime().isBefore(first)) first = event.getStartTime();
        if (event.getEndTime().isAfter(last)) last = event.getEndTime();
        String name = event.getEventType().getName();
        switch (name) {
            case "jdk.ExecutionSample" -> sample(event);
            case "jdk.ThreadPark", "jdk.JavaMonitorEnter", "jdk.GCPhasePause",
                 "jdk.FileRead", "jdk.FileWrite" -> add(name + ".ns", event.getDuration().toNanos());
            case "jdk.ObjectAllocationSample" -> {
                add("allocationBytes", event.getLong("weight"));
                add("alloc:" + event.getClass("objectClass").getName(), event.getLong("weight"));
            }
            case "jdk.JVMInformation" -> System.out.println("vm\t" + event.getString("jvmVersion"));
            case "minecraft.ServerTickTime" -> {
                if (!event.hasField("averageTickDuration")) return;
                add("tickNs", event.getDuration("averageTickDuration").toNanos());
            }
            case "minecraft.ChunkGeneration" -> {
                if (event.hasField("status")) add("stage:" + event.getString("status"), 1);
            }
            default -> { return; }
        }
        add(name, 1);
    }

    public static void main(String[] args) throws Exception {
        var summary = new RecordingSummary();
        try (var recording = new RecordingFile(Path.of(args[0]))) {
            while (recording.hasMoreEvents()) summary.accept(recording.readEvent());
        }
        if (summary.first != Instant.MAX) {
            summary.add("spanMs", summary.last.toEpochMilli() - summary.first.toEpochMilli());
        }
        summary.totals.forEach((key, value) -> System.out.println(key.replaceAll("[\\r\\n\\t]", " ") + "\t" + value));
    }
}
