package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.chunk.ChunkStatus;

public final class FeatureReach {
    private static final LongAdder nearby = new LongAdder();
    private static final Map<ChunkStatus, LongAdder[]> distant = new ConcurrentHashMap<>();

    private FeatureReach() {}

    public static void visit(ChunkPos pos, int x, int z, ChunkStatus status) {
        int range = Math.max(Math.abs(pos.x - x), Math.abs(pos.z - z));
        if (range <= 1) {
            nearby.increment();
            return;
        }
        var calls = distant.computeIfAbsent(status, ignored -> {
            var counts = new LongAdder[9];
            for (int i = 2; i <= 8; i++) counts[i] = new LongAdder();
            return counts;
        });
        calls[range].increment();
        if (status == ChunkStatus.EMPTY && calls[range].sum() == 1)
            org.slf4j.LoggerFactory.getLogger("tickstride_tests")
                    .info("装饰远处区块访问 {} -> {},{}", pos, x, z, new Throwable());
    }

    public static String result() {
        var summary = new TreeMap<String, Long>();
        distant.forEach((status, counts) -> {
            for (int i = 2; i <= 8; i++) if (counts[i].sum() > 0) summary.put(status + "@" + i, counts[i].sum());
        });
        return "装饰邻圈访问 " + nearby.sum() + " 次，远处访问 " + summary;
    }
}
