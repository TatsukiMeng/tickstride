package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.world.level.levelgen.DensityFunction;

public final class ColumnDensity {
    public interface Owner {
        void tickstride$column(int x, int z);
    }

    private static final LongAdder columns = new LongAdder(), values = new LongAdder();
    private final int base;

    public ColumnDensity(int x, int z) {
        base = (x & 3) * 4 + (z & 3);
        if (NoiseAudit.ENABLED) columns.increment();
    }

    public void fill(DensityFunction fn, double[] out, DensityFunction.ContextProvider context) {
        GenerationPath.COLUMNS.mark();
        if (NoiseAudit.ENABLED) fn.fillArray(out, context);
        for (int i = base; i < 128; i += 16) {
            double point = fn.compute(context.forIndex(i));
            if (NoiseAudit.ENABLED && Double.doubleToRawLongBits(out[i]) != Double.doubleToRawLongBits(point))
                throw new IllegalStateException("列内密度不同 " + i + " 原值 " + out[i] + " 新值 " + point);
            out[i] = point;
        }
        if (NoiseAudit.ENABLED) values.add(8);
    }

    public static void reset() {
        columns.reset();
        values.reset();
    }

    public static String result() {
        return "列查询 " + columns.sum() + " 次，核对密度 " + values.sum() + " 个";
    }
}
