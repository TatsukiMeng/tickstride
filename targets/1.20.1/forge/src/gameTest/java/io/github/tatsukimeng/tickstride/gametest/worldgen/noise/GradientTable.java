package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import java.util.concurrent.atomic.LongAdder;
import net.minecraft.util.Mth;

public final class GradientTable {
    private static final LongAdder tables = new LongAdder(), samples = new LongAdder(), adjusted = new LongAdder();
    private final byte[] p;
    private final double[] g = new double[3 * 256];

    public GradientTable(byte[] permutation, int[][] gradients) {
        p = permutation;
        for (int i = 0; i < 256; i++) {
            int[] gradient = gradients[p[i] & 15];
            g[i] = gradient[0];
            g[i + 256] = gradient[1];
            g[i + 512] = gradient[2];
        }
        if (NoiseAudit.ENABLED) tables.increment();
    }

    private double dot(int index, double x, double y, double z) {
        int i = index & 255;
        return g[i] * x + g[i + 256] * y + g[i + 512] * z;
    }

    public double sample(int x, int y, int z, double dx, double dy, double dz, double originalY) {
        int x0 = p[x & 255] + y, x1 = p[(x + 1) & 255] + y;
        int a = p[x0 & 255] + z, b = p[x1 & 255] + z, c = p[(x0 + 1) & 255] + z, d = p[(x1 + 1) & 255] + z;
        return Mth.lerp3(
                Mth.smoothstep(dx),
                Mth.smoothstep(originalY),
                Mth.smoothstep(dz),
                dot(a, dx, dy, dz),
                dot(b, dx - 1, dy, dz),
                dot(c, dx, dy - 1, dz),
                dot(d, dx - 1, dy - 1, dz),
                dot(a + 1, dx, dy, dz - 1),
                dot(b + 1, dx - 1, dy, dz - 1),
                dot(c + 1, dx, dy - 1, dz - 1),
                dot(d + 1, dx - 1, dy - 1, dz - 1));
    }

    public static void check(double expected, double value, boolean changed) {
        if (Double.doubleToRawLongBits(expected) != Double.doubleToRawLongBits(value))
            throw new IllegalStateException("梯度采样不同 " + expected + " / " + value);
        samples.increment();
        if (changed) adjusted.increment();
    }

    public static String result() {
        return "梯度表 " + tables.sum() + " 份，核对 " + samples.sum() + " 次，垂直调整 " + adjusted.sum() + " 次";
    }
}
