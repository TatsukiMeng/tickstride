package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import it.unimi.dsi.fastutil.longs.LongArrayList;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.feature.configurations.OreConfiguration;

public final class OreTrace {
    private static final LongAdder veins = new LongAdder(), positions = new LongAdder(), writes = new LongAdder();
    private final LongArrayList visits = new LongArrayList();
    private final double[] samples;
    private final RandomSource random;
    private final OreVeins.Match match;
    private int sampled, read, visited, written;
    private BlockState expected;

    public OreTrace(OreConfiguration ore, RandomSource random) {
        samples = new double[ore.size];
        this.random = random;
        match = new OreVeins.Match(ore);
    }

    public void sample(double n) {
        samples[sampled++] = n;
    }

    public void visit(BlockPos pos) {
        visits.add(pos.asLong());
    }

    public void predict(BlockState state) {
        if (expected != null) throw new IllegalStateException("原版未写入预期矿物 " + expected);
        expected = match.replacement(state, random);
    }

    public void write(BlockState state) {
        if (state != expected) throw new IllegalStateException("矿脉写入不同 " + state + " / " + expected);
        expected = null;
        written++;
    }

    public void verify(
            WorldGenLevel world,
            boolean success,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height) {
        OreVeins.scan(
                samples.length,
                () -> samples[read++],
                x0,
                x1,
                z0,
                z1,
                y0,
                y1,
                minX,
                minY,
                minZ,
                width,
                height,
                (x, y, z) -> {
                    if (world.isOutsideBuildHeight(y)) return false;
                    if (visited >= visits.size() || BlockPos.asLong(x, y, z) != visits.getLong(visited))
                        throw new IllegalStateException("矿脉顺序不同 " + x + "," + y + "," + z + " 序号 " + visited);
                    visited++;
                    return false;
                });
        if (sampled != read || visited != visits.size() || expected != null || success != (written != 0))
            throw new IllegalStateException("矿脉结果不同 " + minX + "," + minY + "," + minZ);
        veins.increment();
        positions.add(visited);
        writes.add(written);
    }

    public static String result() {
        if (veins.sum() == 0) throw new IllegalStateException("未命中矿脉");
        return "核对矿脉 " + veins.sum() + " 次，位置 " + positions.sum() + " 个，写入 " + writes.sum() + " 次";
    }
}
