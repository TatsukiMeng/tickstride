package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import it.unimi.dsi.fastutil.HashCommon;

public final class EdgeColumns {
    public interface Owner {
        EdgeColumns tickstride$columns();
    }

    // 2048 列约 6 MiB。完整写入后才发布，读到旧槽时坐标仍须匹配。
    private record Column(long pos, double[] data) {}

    private final Column[] table = new Column[2048];

    private int index(long pos) {
        return (int) HashCommon.mix(pos) & (table.length - 1);
    }

    public double[] find(long pos) {
        Column entry = table[index(pos)];
        return entry != null && entry.pos == pos ? entry.data : null;
    }

    public void put(long pos, double[] data) {
        table[index(pos)] = new Column(pos, data);
    }
}
