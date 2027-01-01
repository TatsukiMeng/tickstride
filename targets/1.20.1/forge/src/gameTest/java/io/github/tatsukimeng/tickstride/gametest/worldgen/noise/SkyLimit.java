package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import static net.minecraft.world.level.levelgen.DensityFunctions.*;

import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky.BinaryAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky.BlendAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky.ChoiceAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky.UnaryAccess;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.synth.BlendedNoise;

public final class SkyLimit implements DensityFunction.ContextProvider {
    public interface Owner {
        int tickstride$limit(ChunkPos pos, int height);

        SkyLimit tickstride$sky();
    }

    public interface Water {
        int tickstride$airY();
    }

    private static final LongAdder chunks = new LongAdder(), skipped = new LongAdder(), checked = new LongAdder();
    public final double[] column;
    private DensityFunction.ContextProvider delegate;
    private final int firstAir;

    private SkyLimit(int firstAir) {
        this.firstAir = firstAir;
        column = NoiseAudit.ENABLED ? null : new double[height() + 1];
    }

    public int height() {
        return (firstAir + 64) >> 3;
    }

    public static SkyLimit compute(ChunkPos pos, int airY, DensityFunction terrain) {
        if (airY > 312) return null;
        DensityFunction gradient = gradient(terrain);
        if (gradient == null) return null;
        int bottom = 320;
        for (int y = 320; y >= airY; y -= 8) {
            if (!negativePlane(gradient, pos.getMinBlockX(), y, pos.getMinBlockZ())) break;
            bottom = y;
        }
        if (bottom == 320) return null;
        chunks.increment();
        skipped.add((320 - bottom) * 256L);
        return new SkyLimit(bottom);
    }

    private static boolean negativePlane(DensityFunction gradient, int x, int y, int z) {
        for (int dx = 0; dx <= 16; dx += 4)
            for (int dz = 0; dz <= 16; dz += 4) {
                double value = gradient.compute(new DensityFunction.SinglePointContext(x + dx, y, z + dz));
                // 混合噪声的绝对值小于 2.01，整个范围落入近地表分支。
                if (!(value >= -999997 && value <= -2.01)) return false;
            }
        return true;
    }

    private static DensityFunction unroll(DensityFunction value) {
        if (value instanceof UnaryAccess term
                && term.tickstride$unaryInput() instanceof BinaryAccess product
                && product.tickstride$binaryArgument2() instanceof UnaryAccess shift)
            return shift.tickstride$unaryInput();
        return null;
    }

    private static DensityFunction gradient(DensityFunction terrain) {
        if (!(terrain instanceof BlendAccess blend)
                || !(unroll(unroll(blend.tickstride$blendInput())) instanceof ChoiceAccess choice)
                || !(choice.tickstride$choiceInput() instanceof BinaryAccess sum)
                || !(sum.tickstride$binaryArgument2() instanceof BlendedNoise noise)
                || noise.getClass() != BlendedNoise.class
                || !(choice.tickstride$choiceWhenInRange() instanceof BinaryAccess near)) return null;
        var gradient = sum.tickstride$binaryArgument1();
        var cheese = add(gradient, noise);
        var range = rangeChoice(
                cheese,
                -1000000,
                1.5625,
                min(cheese, near.tickstride$binaryArgument2()),
                choice.tickstride$choiceWhenOutOfRange());
        return matches(terrain, range, 240, 256, 0.1171875) || matches(terrain, range, 304, 320, 0.4) ? gradient : null;
    }

    private static boolean matches(DensityFunction terrain, DensityFunction range, int fromY, int toY, double base) {
        var top = lerp(yClampedGradient(fromY, toY, 1, 0), -0.078125, range);
        return terrain.equals(blendDensity(lerp(yClampedGradient(-64, -40, 0, 1), base, top)));
    }

    public DensityFunction.ContextProvider context(DensityFunction.ContextProvider original) {
        delegate = original;
        return this;
    }

    @Override
    public DensityFunction.FunctionContext forIndex(int idx) {
        return delegate.forIndex(idx);
    }

    @Override
    public void fillAllDirectly(double[] values, DensityFunction function) {
        for (int i = 0; i < values.length; i++) values[i] = function.compute(delegate.forIndex(i));
    }

    public void check(int y, double[] values) {
        if (y < firstAir) return;
        for (double value : values)
            if (!(value <= 0)) throw new IllegalStateException("高空单元出现正密度 y=" + y + " 值 " + value);
        checked.add(values.length);
    }

    public static void reset() {
        chunks.reset();
        skipped.reset();
        checked.reset();
    }

    public static boolean used() {
        return chunks.sum() > 0;
    }

    public static String result() {
        if (NoiseAudit.ENABLED && skipped.sum() != checked.sum())
            throw new IllegalStateException("高空核对数不同 " + skipped.sum() + " / " + checked.sum());
        return "截断 " + chunks.sum() + " 个区块，" + (NoiseAudit.ENABLED ? "核对" : "跳过") + " " + skipped.sum() + " 个方块";
    }
}
