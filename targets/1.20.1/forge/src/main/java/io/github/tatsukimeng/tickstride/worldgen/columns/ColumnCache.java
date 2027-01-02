package io.github.tatsukimeng.tickstride.worldgen.columns;

import it.unimi.dsi.fastutil.HashCommon;
import java.util.OptionalInt;
import java.util.concurrent.atomic.AtomicReferenceArray;
import java.util.function.Predicate;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.synth.BlendedNoise;

public final class ColumnCache {
    public interface Owner {
        ColumnCache tickstride$queries();
    }

    private record Height(long pos, Predicate<BlockState> stop, OptionalInt value) {}

    private record Blocks(long pos, BlockState[] states) {}

    private record Corner(long pos, double[] samples) {}

    private record Surface(long pos, int y) {}

    private record Cell(int x, int z, NoiseChunk noise) {}

    private final AtomicReferenceArray<Cell> cells = new AtomicReferenceArray<>(16);
    private final NoiseGeneratorSettings settings;
    final DensityFunction density;
    private final Height[] heights = new Height[1024];
    private final Blocks[] blocks = new Blocks[256];
    private final Corner[] corners = new Corner[512];
    private final Surface[] surfaces = new Surface[8192];

    private ColumnCache(NoiseGeneratorSettings settings, DensityFunction density) {
        this.settings = settings;
        this.density = density instanceof DensityFunctions.HolderHolder holder
                ? holder.function().value()
                : density;
    }

    public static ColumnCache create(RandomState random, NoiseGeneratorSettings settings) {
        var shape = settings.noiseSettings();
        if (shape.minY() != -64 || shape.height() != 384 || shape.getCellWidth() != 4 || shape.getCellHeight() != 8)
            return null;
        // 同一 RandomState 只检查一次。第三方密度函数可能从外部读取可变状态。
        boolean[] vanilla = {true};
        random.router().mapAll(fn -> {
            Class<?> type = fn.getClass();
            if (type.getNestHost() != DensityFunctions.class && type != BlendedNoise.class) vanilla[0] = false;
            return fn;
        });
        return vanilla[0] ? new ColumnCache(settings, random.router().finalDensity()) : null;
    }

    public boolean matches(NoiseGeneratorSettings actual, LevelHeightAccessor bounds) {
        return settings == actual && bounds.getMinBuildHeight() <= -64 && bounds.getMaxBuildHeight() >= 320;
    }

    // 完整结果装入 final 字段后再发布。并发覆盖或读到旧槽时按完整键决定是否重算。
    private static int index(long key, int size) {
        return (int) HashCommon.mix(key) & (size - 1);
    }

    // 同一 4×4 单元内复用插值器与含水层。取走槽位后仅本次调用能操作这份可变对象。
    public NoiseChunk take(int x, int z) {
        var cell = cells.getAndSet((x & 12) | ((z >> 2) & 3), null);
        return cell != null && cell.x == x && cell.z == z ? cell.noise : null;
    }

    public void release(int x, int z, NoiseChunk noise) {
        cells.lazySet((x & 12) | ((z >> 2) & 3), new Cell(x, z, noise));
    }

    public OptionalInt height(long pos, Predicate<BlockState> stop) {
        var row = heights[index(pos ^ System.identityHashCode(stop), heights.length)];
        return row != null && row.pos == pos && row.stop == stop ? row.value : null;
    }

    public void rememberHeight(long pos, Predicate<BlockState> stop, OptionalInt value) {
        heights[index(pos ^ System.identityHashCode(stop), heights.length)] = new Height(pos, stop, value);
    }

    public NoiseColumn column(long pos) {
        var row = blocks[index(pos, blocks.length)];
        return row != null && row.pos == pos ? new NoiseColumn(-64, row.states.clone()) : null;
    }

    public void rememberColumn(long pos, BlockState[] states) {
        blocks[index(pos, blocks.length)] = new Blocks(pos, states.clone());
    }

    public double[] corner(long pos) {
        var row = corners[index(pos, corners.length)];
        return row != null && row.pos == pos ? row.samples : null;
    }

    public void rememberCorner(long pos, double[] samples) {
        corners[index(pos, corners.length)] = new Corner(pos, samples);
    }

    public int surface(long pos) {
        var row = surfaces[index(pos, surfaces.length)];
        return row != null && row.pos == pos ? row.y : Integer.MIN_VALUE;
    }

    public void rememberSurface(long pos, int y) {
        surfaces[index(pos, surfaces.length)] = new Surface(pos, y);
    }
}
