package io.github.tatsukimeng.tickstride.gametest.worldgen.detail;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import jdk.jfr.Enabled;
import jdk.jfr.Event;
import jdk.jfr.EventType;
import jdk.jfr.Name;
import jdk.jfr.StackTrace;
import net.minecraft.world.level.ChunkPos;

public final class StructureTrace {
    @Name("tickstride.StructureAttempt")
    @StackTrace(false)
    @Enabled(false)
    public static final class Attempt extends Event {
        public String id;
        public int x;
        public int z;
        public int pieces;
        public boolean success;
    }

    @Name("tickstride.StructureStep")
    @StackTrace(false)
    @Enabled(false)
    public static final class Step extends Event {
        public String phase;
        public String id;
        public int x;
        public int z;
        public String method;
        public int calls;
        public long totalNs;
        public long selfNs;
    }

    private static final ThreadLocal<StructureTrace> CURRENT = new ThreadLocal<>();
    private static final EventType TYPE = EventType.getEventType(Step.class);

    private final StructureTrace parent;
    private final String phase;
    private final String id;
    private final ChunkPos pos;
    private final Map<String, Step> totals = new HashMap<>();
    private final ArrayDeque<Frame> stack = new ArrayDeque<>();
    private Attempt attempt;

    private record Frame(Step step, long start) {}

    private StructureTrace(String phase, String id, ChunkPos pos) {
        this.parent = CURRENT.get();
        this.phase = phase;
        this.id = id;
        this.pos = pos;
        CURRENT.set(this);
    }

    public static void start(String phase, String id, ChunkPos pos) {
        if (!TYPE.isEnabled()) return;
        var trace = new StructureTrace(phase, id, pos);
        if (phase.equals("attempt")) {
            var event = new Attempt();
            event.id = id;
            event.x = pos.x;
            event.z = pos.z;
            trace.attempt = event;
            event.begin();
        }
    }

    public static void finish(boolean success, int pieces) {
        var trace = CURRENT.get();
        if (trace == null) return;
        if (trace.attempt != null) {
            trace.attempt.success = success;
            trace.attempt.pieces = pieces;
            trace.attempt.commit();
        }
        for (var step : trace.totals.values()) step.commit();
        if (trace.parent == null) CURRENT.remove();
        else CURRENT.set(trace.parent);
    }

    // 高频的碰撞与模板访问在一次尝试或放置结束时合并写入 JFR。
    public static void enter(String method) {
        var trace = CURRENT.get();
        if (trace == null) return;
        var step = trace.totals.computeIfAbsent(method, trace::step);
        step.calls++;
        trace.stack.push(new Frame(step, System.nanoTime()));
    }

    private Step step(String method) {
        var step = new Step();
        step.phase = phase;
        step.id = id;
        step.x = pos.x;
        step.z = pos.z;
        step.method = method;
        return step;
    }

    public static void leave() {
        var trace = CURRENT.get();
        if (trace == null) return;
        Frame frame = trace.stack.pop();
        long duration = System.nanoTime() - frame.start();
        frame.step().totalNs += duration;
        frame.step().selfNs += duration;
        if (!trace.stack.isEmpty()) trace.stack.peek().step().selfNs -= duration;
    }
}
