package io.github.tatsukimeng.tickstride.worldgen.biomes;

import net.minecraft.world.level.levelgen.DensityFunction;

public final class ClimateSamples {
    public interface Source {
        void tickstride$enableClimate();
    }

    public static void enable(DensityFunction fn) {
        if (fn instanceof Source source) source.tickstride$enableClimate();
    }

    // ShiftA 用 (X, 0, Z)，ShiftB 用 (Z, X, 0)。
    public interface Shift {
        double tickstride$offset(DensityFunction.FunctionContext point);
    }

    public record Offset(int x, int z, double value) {}

    // 只保存同一噪声实例最近的 4×4 个水平位置。匹配的是偏移后的实际输入。
    private record Sample(double x, double y, double z, double value) {}

    private final Sample[] rows = new Sample[16];

    public double sample(
            DensityFunction.NoiseHolder noise, double x, double y, double z, DensityFunction.FunctionContext point) {
        int slot = (point.blockX() & 12) | ((point.blockZ() >> 2) & 3);
        Sample row = rows[slot];
        if (row != null && row.x == x && row.y == y && row.z == z) return row.value;
        double value = noise.getValue(x, y, z);
        rows[slot] = new Sample(x, y, z, value);
        return value;
    }
}
