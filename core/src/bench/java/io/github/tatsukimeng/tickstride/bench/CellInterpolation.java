package io.github.tatsukimeng.tickstride.bench;

public final class CellInterpolation {
    private CellInterpolation() {}

    private static double lerp(double t, double a, double b) {
        return a + t * (b - a);
    }

    // 与 Mth.lerp3 保持相同的 X、Y、Z 运算顺序。相邻 Z 共用两端，八层共用四条竖边。
    public static void fill(
            double n000,
            double n100,
            double n010,
            double n110,
            double n001,
            double n101,
            double n011,
            double n111,
            double[] out) {
        for (int x = 0; x < 4; x++) {
            double dx = x * 0.25;
            double low0 = lerp(dx, n000, n100);
            double high0 = lerp(dx, n010, n110);
            double low1 = lerp(dx, n001, n101);
            double high1 = lerp(dx, n011, n111);
            for (int y = 7, pos = x * 4; y >= 0; y--, pos += 16) {
                double left = lerp(y * 0.125, low0, high0);
                double right = lerp(y * 0.125, low1, high1);
                out[pos] = lerp(0.0, left, right);
                out[pos + 1] = lerp(0.25, left, right);
                out[pos + 2] = lerp(0.5, left, right);
                out[pos + 3] = lerp(0.75, left, right);
            }
        }
    }
}
