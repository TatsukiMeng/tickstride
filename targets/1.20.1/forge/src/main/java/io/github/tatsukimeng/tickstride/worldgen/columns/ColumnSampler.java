package io.github.tatsukimeng.tickstride.worldgen.columns;

import static net.minecraft.world.level.levelgen.DensityFunctions.*;

import java.util.List;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseChunk;

public final class ColumnSampler implements DensityFunction.ContextProvider {
    public interface Access {
        void tickstride$arrayIndex(int value);

        void tickstride$fillSlice(boolean left, int x);
    }

    public interface Context {
        void tickstride$prepare(ColumnCache cache, int x, int z, boolean height);

        void tickstride$select(int y, int z);

        void tickstride$release();
    }

    // 标准主世界从 -64 开始，每层 8 格。高度查询先求 Y=32 以上的角点。
    private static final int LOWER_CELLS = 12;
    private static final int LEVELS = 49;
    private final NoiseChunk noise;
    public final ColumnCache cache;
    private final int startX, startZ, base;
    private final boolean single, skipEast, skipSouth;
    private final double[] upper;
    private DensityFunction.ContextProvider original;
    private boolean partial;
    private int offset;
    private long key;
    private boolean hit;
    private double[] samples;

    public ColumnSampler(NoiseChunk noise, ColumnCache cache, int x, int z, boolean height, boolean single) {
        this.noise = noise;
        this.cache = cache;
        startX = x & ~3;
        startZ = z & ~3;
        base = (x & 3) * 4 + (z & 3);
        this.single = single;
        skipEast = height && x == startX;
        skipSouth = height && z == startZ;
        partial = height;
        upper = height ? new double[LEVELS - LOWER_CELLS] : null;
    }

    public static boolean matches(
            List<NoiseChunk.NoiseInterpolator> samplers, DensityFunction beard, DensityFunction fn) {
        var terrain = mul(samplers.get(0), constant(0.64)).squeeze();
        var ridge =
                mul(constant(1.5), max(samplers.get(3).abs(), samplers.get(4).abs()));
        var caves = rangeChoice(samplers.get(1), -1000000, 0, constant(64), add(samplers.get(2), ridge));
        return add(min(terrain, caves), beard).equals(fn);
    }

    public void corner(NoiseChunk.NoiseInterpolator sampler, double[] out, DensityFunction.ContextProvider context) {
        // 目标列落在单元边界时，对侧角点在两种插值顺序中的权重都为零。
        if ((skipEast && noise.blockX() != startX) || (skipSouth && noise.blockZ() != startZ)) return;
        int levels = partial ? upper.length : LEVELS;
        if (offset == 0) {
            key = ChunkPos.asLong(noise.blockX(), noise.blockZ());
            samples = cache.corner(key);
            hit = samples != null && samples.length >= 8 * levels;
            if (!hit) samples = new double[8 * levels];
        }
        if (hit) {
            int stride = samples.length / 8;
            System.arraycopy(samples, offset + stride - levels, out, LEVELS - levels, levels);
        } else {
            if (partial) {
                original = context;
                sampler.fillArray(upper, this);
                System.arraycopy(upper, 0, out, LOWER_CELLS, levels);
            } else sampler.fillArray(out, context);
            System.arraycopy(out, LEVELS - levels, samples, offset, levels);
        }
        offset += samples.length / 8;
        if (offset == samples.length) {
            if (!hit) cache.rememberCorner(key, samples);
            offset = 0;
        }
    }

    @Override
    public DensityFunction.FunctionContext forIndex(int i) {
        // 函数上下文使用世界 Y，CacheOnce 的数组索引从截取段的零位开始。
        var point = original.forIndex(i + LOWER_CELLS);
        ((Access) noise).tickstride$arrayIndex(i);
        return point;
    }

    @Override
    public void fillAllDirectly(double[] out, DensityFunction function) {
        for (int i = 0; i < out.length; i++) out[i] = function.compute(forIndex(i));
    }

    public void select(int y, int z) {
        if (partial && y < LOWER_CELLS) {
            partial = false;
            ((Access) noise).tickstride$fillSlice(true, startX >> 2);
            noise.advanceCellX(0);
        }
        noise.selectCellYZ(y, z);
    }

    public void release() {
        if (single && upper == null) cache.release(startX, startZ, noise);
    }

    public void cell(DensityFunction fn, double[] out, DensityFunction.ContextProvider context) {
        if (!single) {
            fn.fillArray(out, context);
            return;
        }
        for (int i = base; i < 128; i += 16) out[i] = fn.compute(context.forIndex(i));
    }
}
