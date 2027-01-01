package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import java.util.concurrent.atomic.LongAdder;

public final class NoiseAudit {
    public static final boolean ENABLED = Boolean.getBoolean("tickstride.audit");
    private static final LongAdder reads = new LongAdder();

    private static final LongAdder edges = new LongAdder(), hits = new LongAdder();

    public static void edge(boolean hit) {
        edges.increment();
        if (hit) hits.increment();
    }

    public static void compare(double[] cached, int offset, double[] actual, int x, int z) {
        for (int i = 0; i < actual.length; i++) {
            if (Double.doubleToRawLongBits(actual[i]) != Double.doubleToRawLongBits(cached[offset + i]))
                throw new IllegalStateException("切片不同 " + x + "," + z + " 索引 " + (offset + i));
        }
    }

    public static String edges() {
        return "边界列 " + edges.sum() + " 次，逐位核对命中 " + hits.sum() + " 次";
    }

    private NoiseAudit() {}

    public static void interpolation(double before, double after) {
        if (Double.doubleToRawLongBits(before) != Double.doubleToRawLongBits(after))
            throw new IllegalStateException("插值结果不同 " + before + " / " + after);
        reads.increment();
    }

    public static void reset() {
        reads.reset();
        edges.reset();
        hits.reset();
    }

    public static String reads() {
        return "逐点核对插值 " + reads.sum() + " 次";
    }
}
