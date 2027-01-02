package io.github.tatsukimeng.tickstride.worldgen.columns;

import static net.minecraft.world.level.levelgen.DensityFunctions.*;

import java.util.List;
import net.minecraft.util.KeyDispatchDataCodec;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseChunk;

public final class ColumnSampler implements DensityFunction.ContextProvider {
    public interface Compiled {
        DensityFunction original();

        DensityFunction[] leaves();
    }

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
    private final int startX, startZ;
    public final DensityFunction cell;
    private final boolean skipEast, skipSouth;
    private final double[] upper;
    private DensityFunction.ContextProvider original;
    private boolean partial;
    private int offset;
    private long key;
    private boolean hit;
    private double[] samples;

    public ColumnSampler(NoiseChunk noise, ColumnCache cache, int x, int z, boolean height, DensityFunction fn) {
        this.noise = noise;
        this.cache = cache;
        startX = x & ~3;
        startZ = z & ~3;
        cell = fn == null ? null : new ColumnCell(fn, (x & 3) * 4 + (z & 3));
        partial = height && cell != null;
        skipEast = partial && x == startX;
        skipSouth = partial && z == startZ;
        upper = partial ? new double[LEVELS - LOWER_CELLS] : null;
    }

    public static boolean matches(
            List<NoiseChunk.NoiseInterpolator> samplers, DensityFunction beard, DensityFunction fn, ColumnCache cache) {
        if (fn instanceof Compiled root) {
            // 编译后的地形只引用这五个插值器。确认它来自本次随机状态，外层仍只加结构项。
            var parts = root.leaves();
            if (parts.length != 2 || !(parts[0] instanceof Compiled body) || body.original() != cache.density)
                return false;
            var inputs = body.leaves();
            if (inputs.length != 5) return false;
            for (int i = 0; i < inputs.length; i++) if (inputs[i] != samplers.get(i)) return false;
            return add(parts[0], beard).equals(root.original());
        }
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
        if (cell != null && upper == null) cache.release(startX, startZ, noise);
    }

    private record ColumnCell(DensityFunction source, int base) implements DensityFunction.SimpleFunction {
        @Override
        public void fillArray(double[] out, ContextProvider context) {
            for (int i = base; i < 128; i += 16) out[i] = source.compute(context.forIndex(i));
        }

        @Override
        public double compute(FunctionContext point) {
            return source.compute(point);
        }

        @Override
        public double minValue() {
            return source.minValue();
        }

        @Override
        public double maxValue() {
            return source.maxValue();
        }

        @Override
        public KeyDispatchDataCodec<? extends DensityFunction> codec() {
            return source.codec();
        }
    }
}
