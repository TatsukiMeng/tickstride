package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import static net.minecraft.world.level.levelgen.DensityFunctions.*;

import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells.BeardAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells.Corners;
import java.util.List;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.util.Mth;
import net.minecraft.world.level.levelgen.Beardifier;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseChunk;

public final class CellDensity {
    private static final LongAdder cells = new LongAdder(), structures = new LongAdder(), caves = new LongAdder();
    private static final boolean BANDS = Boolean.getBoolean("tickstride.bands");
    private static final LongAdder bypassed = new LongAdder();
    private final StructureBand band;
    private final Corners terrain, toggle, width, ridgeA, ridgeB;
    private final DensityFunction original, beard;
    private final double minCave;
    private final double[] gate = new double[128],
            thickness = new double[128],
            a = new double[128],
            b = new double[128];
    private final double[] expected = NoiseAudit.ENABLED ? new double[128] : null;

    public static DensityFunction matchCaves(
            List<NoiseChunk.NoiseInterpolator> samplers, DensityFunction beard, DensityFunction actual) {
        var base = mul(samplers.get(0), constant(0.64)).squeeze();
        var ridge =
                mul(constant(1.5), max(samplers.get(3).abs(), samplers.get(4).abs()));
        var noodle = rangeChoice(samplers.get(1), -1000000, 0, constant(64), add(samplers.get(2), ridge));
        var function = add(min(base, noodle), beard);
        return function.equals(actual) ? noodle : null;
    }

    public static CellDensity match(
            List<NoiseChunk.NoiseInterpolator> samplers, DensityFunction beard, DensityFunction actual) {
        var noodle = matchCaves(samplers, beard, actual);
        if (noodle == null) return null;
        if (beard.getClass() == Beardifier.class) {
            var pieces = (BeardAccess) beard;
            if (!pieces.tickstride$pieces().hasNext()
                    && !pieces.tickstride$junctions().hasNext()) beard = null;
        }
        return new CellDensity(samplers, actual, beard, noodle.minValue());
    }

    private CellDensity(
            List<NoiseChunk.NoiseInterpolator> samplers,
            DensityFunction original,
            DensityFunction beard,
            double minCave) {
        this.original = original;
        this.beard = beard;
        band = beard == null
                ? StructureBand.EMPTY
                : BANDS && beard.getClass() == Beardifier.class
                        ? StructureBand.collect((BeardAccess) beard)
                        : StructureBand.ALL;
        this.minCave = minCave;
        terrain = (Corners) samplers.get(0);
        toggle = (Corners) samplers.get(1);
        width = (Corners) samplers.get(2);
        ridgeA = (Corners) samplers.get(3);
        ridgeB = (Corners) samplers.get(4);
    }

    // 与 Mth.lerp3 保持相同的 X、Y、Z 运算顺序。相邻 Z 共用两端，八层共用四条竖边。
    private static void interpolate(Corners n, double[] out) {
        for (int x = 0; x < 4; x++) {
            double dx = x * 0.25;
            double low0 = Mth.lerp(dx, n.tickstride$n000(), n.tickstride$n100());
            double high0 = Mth.lerp(dx, n.tickstride$n010(), n.tickstride$n110());
            double low1 = Mth.lerp(dx, n.tickstride$n001(), n.tickstride$n101());
            double high1 = Mth.lerp(dx, n.tickstride$n011(), n.tickstride$n111());
            for (int y = 7, pos = x * 4; y >= 0; y--, pos += 16) {
                double left = Mth.lerp(y * 0.125, low0, high0);
                double right = Mth.lerp(y * 0.125, low1, high1);
                out[pos] = Mth.lerp(0.0, left, right);
                out[pos + 1] = Mth.lerp(0.25, left, right);
                out[pos + 2] = Mth.lerp(0.5, left, right);
                out[pos + 3] = Mth.lerp(0.75, left, right);
            }
        }
    }

    public int structureTop() {
        return band.top();
    }

    public void fill(double[] out, NoiseChunk chunk) {
        interpolate(terrain, out);
        interpolate(toggle, gate);
        boolean loaded = false;
        for (int i = 0; i < 128; i++) {
            double t = Mth.clamp(out[i] * 0.64, -1, 1);
            double density = t / 2 - t * t * t / 24;
            if (density >= minCave && (gate[i] >= 0 || gate[i] < -1000000)) {
                if (!loaded) {
                    interpolate(width, thickness);
                    interpolate(ridgeA, a);
                    interpolate(ridgeB, b);
                    loaded = true;
                }
                density = Math.min(density, thickness[i] + 1.5 * Math.max(Math.abs(a[i]), Math.abs(b[i])));
            }
            out[i] = density;
        }
        boolean applies = beard != null && band.intersects(chunk.blockY());
        if (applies) {
            beard.fillArray(gate, chunk);
            for (int i = 0; i < 128; i++) out[i] += gate[i];
        } else {
            for (int i = 0; i < 128; i++) out[i] += 0.0;
        }
        if (NoiseAudit.ENABLED) {
            original.fillArray(expected, chunk);
            for (int i = 0; i < 128; i++) {
                if (Double.doubleToRawLongBits(expected[i]) != Double.doubleToRawLongBits(out[i]))
                    throw new IllegalStateException("最终密度不同 " + chunk.blockX() + "," + chunk.blockY() + ","
                            + chunk.blockZ() + " 索引 " + i + " 原值 " + expected[i] + " 新值 " + out[i]);
            }
            cells.increment();
            if (loaded) caves.increment();
            if (applies) structures.increment();
            else if (beard != null) bypassed.increment();
        }
    }

    public static String bands() {
        return "省去结构修正 " + bypassed.sum() + " 个单元";
    }

    public static void reset() {
        cells.reset();
        structures.reset();
        caves.reset();
        bypassed.reset();
    }

    public static String result() {
        return "核对最终密度 " + cells.sum() * 128 + " 个，细洞单元 " + caves.sum() + " 个，结构单元 " + structures.sum() + " 个";
    }
}
