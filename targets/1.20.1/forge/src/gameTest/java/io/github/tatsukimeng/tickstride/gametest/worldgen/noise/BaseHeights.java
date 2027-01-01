package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import it.unimi.dsi.fastutil.HashCommon;
import java.util.OptionalInt;
import java.util.concurrent.atomic.LongAdder;
import java.util.function.Predicate;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.RandomState;

public final class BaseHeights {
    private static final LongAdder queries = new LongAdder(), hits = new LongAdder();

    private record Entry(
            long pos, RandomState random, Predicate<BlockState> type, int minY, int height, OptionalInt value) {}

    private final Entry[] table = new Entry[2048];

    private int index(long pos, Predicate<BlockState> type) {
        return ((int) HashCommon.mix(pos) ^ System.identityHashCode(type)) & (table.length - 1);
    }

    public OptionalInt find(int x, int z, LevelHeightAccessor bounds, RandomState random, Predicate<BlockState> type) {
        long pos = ChunkPos.asLong(x, z);
        Entry entry = table[index(pos, type)];
        if (NoiseAudit.ENABLED) queries.increment();
        if (entry != null
                && entry.pos == pos
                && entry.random == random
                && entry.type == type
                && entry.minY == bounds.getMinBuildHeight()
                && entry.height == bounds.getHeight()) return entry.value;
        return null;
    }

    public void put(
            int x,
            int z,
            LevelHeightAccessor bounds,
            RandomState random,
            Predicate<BlockState> type,
            OptionalInt value) {
        long pos = ChunkPos.asLong(x, z);
        table[index(pos, type)] = new Entry(pos, random, type, bounds.getMinBuildHeight(), bounds.getHeight(), value);
    }

    public static void check(int x, int z, OptionalInt cached, OptionalInt result) {
        if (!result.equals(cached))
            throw new IllegalStateException("结构选址高度不同 " + x + "," + z + " 原值 " + result + " 缓存 " + cached);
        hits.increment();
    }

    public static void reset() {
        queries.reset();
        hits.reset();
    }

    public static String result() {
        return "选址高度查询 " + queries.sum() + " 次，核对命中 " + hits.sum() + " 次";
    }
}
