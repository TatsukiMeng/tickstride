package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import java.util.function.DoubleSupplier;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.BulkSectionAccess;
import net.minecraft.world.level.levelgen.feature.configurations.OreConfiguration;
import net.minecraft.world.level.levelgen.structure.templatesystem.TagMatchTest;

public final class OreVeins {
    private OreVeins() {}

    public static boolean supports(OreConfiguration ore) {
        if (ore.discardChanceOnAirExposure != 0 || ore.size < 1 || ore.size > 64) return false;
        var rules = ore.targetStates;
        return (rules.size() == 1 || rules.size() == 2 && rules.get(1).target.getClass() == TagMatchTest.class)
                && rules.get(0).target.getClass() == TagMatchTest.class;
    }

    static final class Match {
        private final OreConfiguration.TargetBlockState first, second;
        private BlockState input, output;

        Match(OreConfiguration ore) {
            first = ore.targetStates.get(0);
            second = ore.targetStates.size() == 2 ? ore.targetStates.get(1) : null;
        }

        BlockState replacement(BlockState state, RandomSource random) {
            if (state == input) return output;
            input = state;
            if (first.target.test(state, random)) output = first.state;
            else if (second != null && second.target.test(state, random)) output = second.state;
            else output = null;
            return output;
        }
    }

    @FunctionalInterface
    interface Visitor {
        boolean visit(int x, int y, int z);
    }

    public static boolean place(
            WorldGenLevel world,
            RandomSource random,
            OreConfiguration ore,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height) {
        var match = new Match(ore);
        var pos = new BlockPos.MutableBlockPos();
        try (var sections = new BulkSectionAccess(world)) {
            return scan(
                    ore.size,
                    random::nextDouble,
                    x0,
                    x1,
                    z0,
                    z1,
                    y0,
                    y1,
                    minX,
                    minY,
                    minZ,
                    width,
                    height,
                    (x, y, z) -> {
                        if (world.isOutsideBuildHeight(y) || !world.ensureCanWrite(pos.set(x, y, z))) return false;
                        var section = sections.getSection(pos);
                        if (section == null) return false;
                        BlockState state = section.getBlockState(x & 15, y & 15, z & 15);
                        BlockState replacement = match.replacement(state, random);
                        if (replacement == null) return false;
                        section.setBlockState(x & 15, y & 15, z & 15, replacement, false);
                        return true;
                    });
        }
    }

    static boolean scan(
            int size,
            DoubleSupplier sample,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height,
            Visitor visitor) {
        GenerationPath.VEINS.mark();
        double[] spheres = new double[size * 4];
        for (int i = 0; i < size; i++) {
            float t = (float) i / size;
            int p = i * 4;
            spheres[p] = Mth.lerp(t, x0, x1);
            spheres[p + 1] = Mth.lerp(t, y0, y1);
            spheres[p + 2] = Mth.lerp(t, z0, z1);
            double scale = sample.getAsDouble() * size / 16;
            spheres[p + 3] = ((Mth.sin((float) Math.PI * t) + 1F) * scale + 1) / 2;
        }
        removeContained(spheres);
        int[] rows = new int[width * height];
        boolean wrote = false;
        for (int p = 0; p < spheres.length; p += 4) {
            double r = spheres[p + 3];
            if (r < 0) continue;
            double cx = spheres[p], cy = spheres[p + 1], cz = spheres[p + 2];
            int xEnd = Mth.floor(cx + r), yEnd = Mth.floor(cy + r);
            int zStart = Mth.floor(cz - r) - minZ, zEnd = Mth.floor(cz + r) - minZ;
            int span = (-1 << zStart) & ((2 << zEnd) - 1);
            for (int x = Mth.floor(cx - r); x <= xEnd; x++) {
                double dx = (x + 0.5 - cx) / r;
                double xx = dx * dx;
                if (xx >= 1) continue;
                for (int y = Mth.floor(cy - r); y <= yEnd; y++) {
                    double dy = (y + 0.5 - cy) / r;
                    double xy = xx + dy * dy;
                    if (xy >= 1) continue;
                    int row = x - minX + (y - minY) * width;
                    // 重叠球体只枚举尚未访问的 Z，保留原来的升序。
                    for (int bits = span & ~rows[row]; bits != 0; bits &= bits - 1) {
                        int bit = Integer.numberOfTrailingZeros(bits);
                        int z = minZ + bit;
                        double dz = (z + 0.5 - cz) / r;
                        if (xy + dz * dz < 1) {
                            rows[row] |= 1 << bit;
                            wrote |= visitor.visit(x, y, z);
                        }
                    }
                }
            }
        }
        return wrote;
    }

    private static void removeContained(double[] data) {
        for (int a = 0; a < data.length; a += 4) {
            double r = data[a + 3];
            if (r < 0) continue;
            for (int b = a + 4; b < data.length; b += 4) {
                if (data[b + 3] < 0) continue;
                double dr = r - data[b + 3];
                double dx = data[a] - data[b], dy = data[a + 1] - data[b + 1], dz = data[a + 2] - data[b + 2];
                if (dr * dr > dx * dx + dy * dy + dz * dz) {
                    if (dr > 0) data[b + 3] = -1;
                    else {
                        data[a + 3] = -1;
                        break;
                    }
                }
            }
        }
    }
}
