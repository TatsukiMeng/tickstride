package io.github.tatsukimeng.tickstride.gametest.worldgen.detail;

import jdk.jfr.Enabled;
import jdk.jfr.Event;
import jdk.jfr.EventType;
import jdk.jfr.Name;
import jdk.jfr.StackTrace;

@Name("tickstride.TerrainQuery")
@Enabled(false)
@StackTrace(false)
public final class TerrainQuery extends Event {
    private static final ThreadLocal<TerrainQuery> ACTIVE = new ThreadLocal<>();
    private static final EventType TYPE = EventType.getEventType(TerrainQuery.class);

    public String kind;
    public int x;
    public int z;
    public int surfaces;

    public static void start(String kind, int x, int z) {
        if (!TYPE.isEnabled()) return;
        var event = new TerrainQuery();
        event.x = x;
        event.z = z;
        event.kind = kind;
        ACTIVE.set(event);
        StructureTrace.enter(kind.equals("col") ? "getBaseColumn" : "getBaseHeight");
        event.begin();
    }

    public static void surface() {
        var event = ACTIVE.get();
        if (event != null) event.surfaces++;
    }

    public static void finish() {
        var event = ACTIVE.get();
        if (event == null) return;
        event.commit();
        StructureTrace.leave();
        ACTIVE.remove();
    }
}
