package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import io.github.tatsukimeng.tickstride.bench.CellSamples;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells.Corners;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.commands.Commands;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.Mth;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraftforge.event.RegisterCommandsEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class CellSession {
    private static final int REPETITIONS = 32;
    private static final long WARMUP_NS = 200_000_000L;
    private static final Logger LOG = LoggerFactory.getLogger("tickstride_tests");
    private static final ThreadLocal<List<CellSamples.Cell>> collecting = new ThreadLocal<>();
    private CellSamples samples;

    public void register(RegisterCommandsEvent event) {
        event.getDispatcher()
                .register(Commands.literal("tickstride_cells")
                        .requires(source -> source.hasPermission(4) && source.getEntity() == null)
                        .then(Commands.literal("capture")
                                .executes(ctx -> run(ctx.getSource().getServer().overworld(), true)))
                        .then(Commands.literal("compare")
                                .executes(ctx -> run(ctx.getSource().getServer().overworld(), false))));
    }

    private int run(ServerLevel level, boolean capture) {
        try {
            if (capture) {
                CellSamples data = sample(level);
                data.write(Path.of("cells.bin"));
                samples = data;
            } else {
                if (samples == null) throw new IllegalStateException("请先执行 capture");
                compare(samples);
            }
            LOG.info(
                    "Tickstride 插值完成，种子 {}，单元 {}",
                    samples.seed(),
                    samples.cells().size());
            return 1;
        } catch (IOException | RuntimeException error) {
            LOG.error("Tickstride 插值失败，{}", error.getMessage(), error);
            return 0;
        }
    }

    static CellSamples sample(ServerLevel level) {
        var source = level.getChunkSource();
        if (!(source.getGenerator() instanceof NoiseBasedChunkGenerator generator))
            throw new IllegalArgumentException("需要原版噪声生成器");
        var settings = generator.generatorSettings().value().noiseSettings();
        if (settings.getCellWidth() != 4 || settings.getCellHeight() != 8)
            throw new IllegalArgumentException("需要 4×8×4 插值单元");
        var cells = new ArrayList<CellSamples.Cell>();
        collecting.set(cells);
        try {
            for (int i = 1; i <= 4; i++) {
                generator.getBaseColumn((10000 + 80 * i) * 16, 160000, level, source.randomState());
            }
        } finally {
            collecting.remove();
        }
        return new CellSamples(level.getSeed(), cells);
    }

    public static void capture(List<NoiseChunk.NoiseInterpolator> samplers) {
        var cells = collecting.get();
        if (cells == null) return;
        for (var sampler : samplers) {
            var n = (Corners) sampler;
            double[] corners = {
                n.tickstride$n000(), n.tickstride$n100(), n.tickstride$n010(), n.tickstride$n110(),
                n.tickstride$n001(), n.tickstride$n101(), n.tickstride$n011(), n.tickstride$n111()
            };
            double[] expected = new double[CellSamples.POINTS];
            original(corners, expected);
            cells.add(new CellSamples.Cell(corners, expected));
        }
    }

    static void original(double[] n, double[] out) {
        for (int y = 7, i = 0; y >= 0; y--)
            for (int x = 0; x < 4; x++)
                for (int z = 0; z < 4; z++)
                    out[i++] = Mth.lerp3(x * 0.25, y * 0.125, z * 0.25, n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7]);
    }

    private static long measure(CellSamples data, double[][] out, boolean batch) {
        long start = System.nanoTime();
        for (int pass = 0; pass < REPETITIONS; pass++) {
            for (int i = 0; i < out.length; i++) {
                var cell = data.cells().get(i);
                if (batch) cell.interpolate(out[i]);
                else original(cell.corners(), out[i]);
            }
        }
        long duration = System.nanoTime() - start;
        for (int i = 0; i < out.length; i++) data.compare(batch ? "批量" : "原版", i, out[i]);
        return duration / REPETITIONS;
    }

    private static void compare(CellSamples data) {
        data.verify();
        double[][] out = new double[data.cells().size()][CellSamples.POINTS];
        // 热替换会使编译过的方法失效。两边一起预热，再平衡先后顺序。
        long warmup = System.nanoTime();
        do {
            measure(data, out, false);
            measure(data, out, true);
        } while (System.nanoTime() - warmup < WARMUP_NS);
        for (int i = 1; i <= 4; i++) {
            boolean batchFirst = i % 2 == 0;
            long first = measure(data, out, batchFirst);
            long second = measure(data, out, !batchFirst);
            LOG.info(
                    "Tickstride 插值对照 {}，先执行{}，原版 {} ns，批量 {} ns，每边 {} 次取均值",
                    i,
                    batchFirst ? "批量" : "原版",
                    batchFirst ? second : first,
                    batchFirst ? first : second,
                    REPETITIONS);
        }
    }
}
