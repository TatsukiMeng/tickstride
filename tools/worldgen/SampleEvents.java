import java.io.PrintWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordingFile;

// 只传方法字典、采样栈和游戏事件区间。时间相对同一份录制的首条记录。
class SampleEvents {
    private final Map<String, String> mappings = new HashMap<>();
    private final Map<String, Integer> methods = new HashMap<>();
    private final PrintWriter out = new PrintWriter(System.out);
    private Instant origin;
    private long pauses;

    private void load(Path path) throws Exception {
        if (!Files.exists(path)) return;
        try (var lines = Files.lines(path)) {
            lines.filter(line -> line.startsWith("\t") && line.contains(" m_")).forEach(line -> {
                String[] parts = line.trim().split(" ");
                if (parts.length == 3 && parts[2].startsWith("m_")) mappings.put(parts[2], parts[0]);
            });
        }
    }

    private int intern(String method) {
        int id = methods.size();
        out.println("m\t" + id + "\t" + method);
        return id;
    }

    private void accept(RecordedEvent event) {
        if (origin == null) origin = event.getStartTime();
        long start = Duration.between(origin, event.getStartTime()).toNanos();
        long end = start + event.getDuration().toNanos();
        String type;
        String id = "-";
        switch (event.getEventType().getName()) {
            case "jdk.ExecutionSample" -> {
                var thread = event.getThread("sampledThread");
                var line = new StringBuilder("s\t").append(thread.getJavaThreadId()).append('\t').append(start);
                var stack = event.getStackTrace();
                if (stack != null) for (var frame : stack.getFrames()) {
                    var method = frame.getMethod();
                    var name = method.getType().getName() + "." + mappings.getOrDefault(method.getName(), method.getName());
                    line.append('\t').append(methods.computeIfAbsent(name, this::intern));
                }
                out.println(line);
                return;
            }
            case "jdk.GarbageCollection" -> {
                pauses += event.getLong("sumOfPauses");
                return;
            }
            case "tickstride.StructureAttempt" -> {
                type = "attempt";
                id = event.getString("id");
            }
            case "tickstride.Placement" -> {
                type = event.getString("kind").equals("structure") ? "structure" : "feature";
                id = event.getString("id");
            }
            case "tickstride.TerrainQuery" -> {
                type = "query";
                id = event.getString("kind");
            }
            case "tickstride.Decoration" -> type = "decoration";
            case "tickstride.Fill" -> type = "fill";
            case "tickstride.NoiseTask" -> {
                type = event.getBoolean("release") ? "release" : "noise";
                start += event.getLong("queueNs");
            }
            case "minecraft.ChunkGeneration" -> {
                type = "stage";
                id = event.getString("status");
            }
            default -> { return; }
        }
        if (event.getThread() != null && end > start)
            out.println("w\t" + event.getThread().getJavaThreadId() + "\t" + start + "\t" + end + "\t" + type + "\t" + id);
    }

    public static void main(String[] args) throws Exception {
        var reader = new SampleEvents();
        reader.load(Path.of(args[1]));
        try (var recording = new RecordingFile(Path.of(args[0]))) {
            while (recording.hasMoreEvents()) reader.accept(recording.readEvent());
        }
        reader.out.println("gc\t" + reader.pauses);
        reader.out.flush();
    }
}
