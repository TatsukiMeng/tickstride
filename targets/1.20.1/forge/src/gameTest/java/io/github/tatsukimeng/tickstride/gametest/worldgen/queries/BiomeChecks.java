package io.github.tatsukimeng.tickstride.gametest.worldgen.queries;

import io.github.tatsukimeng.tickstride.worldgen.biomes.ClimateSamples;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.util.LinearCongruentialGenerator;
import net.minecraft.world.level.biome.BiomeManager;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.biome.Climate;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.Noises;
import net.minecraft.world.level.levelgen.RandomState;

public final class BiomeChecks {
    private BiomeChecks() {}

    public static void positions(GameTestHelper test) {
        var registry = test.getLevel().registryAccess().registryOrThrow(Registries.BIOME);
        var plains = registry.getHolderOrThrow(Biomes.PLAINS);
        var ocean = registry.getHolderOrThrow(Biomes.OCEAN);
        int[] reads = {0};
        var picked = new BlockPos.MutableBlockPos();
        for (long seed : new long[] {0, -1, 280688, Long.MAX_VALUE, Long.MIN_VALUE}) {
            var manager = new BiomeManager(
                    (x, y, z) -> {
                        reads[0]++;
                        picked.set(x, y, z);
                        return plains;
                    },
                    seed);
            int points = 0;
            reads[0] = 0;
            for (int base : new int[] {-30000000, -1, 0, 30000000}) {
                for (int dx = 0; dx < 4; dx++)
                    for (int dy = 0; dy < 4; dy++)
                        for (int dz = 0; dz < 4; dz++) {
                            var pos = new BlockPos(base + 2 + dx, 2 + dy, 2 - base + dz);
                            test.assertTrue(manager.getBiome(pos) == plains, "群系来源变化");
                            test.assertTrue(picked.equals(reference(seed, pos)), "群系采样坐标不同 " + pos);
                            points++;
                        }
            }
            test.assertTrue(reads[0] == points, "每个方块应恰好读取一次群系");
            if (seed == 280688) {
                manager.getBiome(new BlockPos(2, 4, 5));
                test.assertTrue(picked.equals(BlockPos.ZERO), "等距时应保留第一个角点");
            }
            test.assertTrue(
                    manager.withDifferentSource((x, y, z) -> ocean).getBiome(BlockPos.ZERO) == ocean, "切换群系来源未生效");
        }
        test.succeed();
    }

    private static BlockPos reference(long seed, BlockPos pos) {
        int x = pos.getX() - 2, y = pos.getY() - 2, z = pos.getZ() - 2;
        double best = Double.POSITIVE_INFINITY;
        BlockPos picked = null;
        for (int i = 0; i < 8; i++) {
            int a = (x >> 2) + (i >> 2), b = (y >> 2) + ((i >> 1) & 1), c = (z >> 2) + (i & 1);
            long state = seed;
            for (int step = 0; step < 2; step++) {
                state = LinearCongruentialGenerator.next(state, a);
                state = LinearCongruentialGenerator.next(state, b);
                state = LinearCongruentialGenerator.next(state, c);
            }
            double px = x * 0.25 - a + offset(state);
            state = LinearCongruentialGenerator.next(state, seed);
            double py = y * 0.25 - b + offset(state);
            state = LinearCongruentialGenerator.next(state, seed);
            double pz = z * 0.25 - c + offset(state);
            double distance = pz * pz + py * py + px * px;
            if (distance < best) {
                best = distance;
                picked = new BlockPos(a, b, c);
            }
        }
        return picked;
    }

    private static double offset(long state) {
        return (Math.floorMod(state >> 24, 1024) / 1024.0 - 0.5) * 0.9;
    }

    public static void climate(GameTestHelper test) {
        var registries = test.getLevel().registryAccess();
        var noises = registries.lookupOrThrow(Registries.NOISE);
        var settings =
                registries.registryOrThrow(Registries.NOISE_SETTINGS).getOrThrow(NoiseGeneratorSettings.OVERWORLD);
        var random = RandomState.create(settings, noises, 20261231L);
        var sampler = random.sampler();
        var router = random.router();
        test.assertTrue(sampler.temperature() instanceof ClimateSamples.Source, "气候缓存未装载");
        var jobs = new CompletableFuture<?>[4];
        for (int lane = 0; lane < jobs.length; lane++) {
            int start = lane * 8 - 12;
            jobs[lane] = CompletableFuture.runAsync(() -> {
                for (int x = start; x < start + 4; x++)
                    for (int y = -16; y < 80; y++) {
                        int z = -x - 1;
                        var p = new DensityFunction.SinglePointContext(x * 4, y * 4, z * 4);
                        var expected = Climate.target(
                                (float) router.temperature().compute(p),
                                (float) router.vegetation().compute(p),
                                (float) router.continents().compute(p),
                                (float) router.erosion().compute(p),
                                (float) router.depth().compute(p),
                                (float) router.ridges().compute(p));
                        if (!sampler.sample(x, y, z).equals(expected)) throw new AssertionError("气候参数不同 " + p);
                    }
            });
        }
        CompletableFuture.allOf(jobs).join();
        var holder = new DensityFunction.NoiseHolder(
                noises.getOrThrow(Noises.TEMPERATURE), random.getOrCreateNoise(Noises.TEMPERATURE));
        var samples = new ClimateSamples();
        var point = new DensityFunction.SinglePointContext(0, 0, 0);
        for (double y : new double[] {0, 12.5, 12.5, -19.25, 0}) {
            double raw = holder.getValue(-2.125, y, 3);
            double sampled = samples.sample(holder, -2.125, y, 3, point);
            test.assertTrue(Double.doubleToRawLongBits(raw) == Double.doubleToRawLongBits(sampled), "噪声复用忽略了 Y");
        }
        test.succeed();
    }
}
