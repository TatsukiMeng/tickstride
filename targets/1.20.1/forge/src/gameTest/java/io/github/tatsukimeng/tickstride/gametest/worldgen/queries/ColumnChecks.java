package io.github.tatsukimeng.tickstride.gametest.worldgen.queries;

import io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns.ColumnInvoker;
import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnCache;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.biome.FixedBiomeSource;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.RandomState;

public final class ColumnChecks {
    private ColumnChecks() {}

    public static void check(GameTestHelper test) {
        var registries = test.getLevel().registryAccess();
        var settings = registries
                .registryOrThrow(Registries.NOISE_SETTINGS)
                .getHolderOrThrow(NoiseGeneratorSettings.OVERWORLD);
        var source = new FixedBiomeSource(
                registries.registryOrThrow(Registries.BIOME).getHolderOrThrow(Biomes.PLAINS));
        // 子类走游戏的完整列查询，可在同一 JVM 对照每个 Y 和高度判定。
        var reference = new NoiseBasedChunkGenerator(source, settings) {};
        var generator = new NoiseBasedChunkGenerator(source, settings);
        var bounds = LevelHeightAccessor.create(-64, 384);
        var clipped = LevelHeightAccessor.create(0, 128);
        for (long seed : new long[] {20261231L, -227L}) {
            var random = RandomState.create(settings.value(), registries.lookupOrThrow(Registries.NOISE), seed);
            var cache = ((ColumnCache.Owner) (Object) random).tickstride$queries();
            test.assertTrue(cache != null, "原版主世界没有建立单列缓存");
            checkLowerCells(test, reference, generator, bounds, random, cache, -104, 408);
            checkLowerCells(test, reference, generator, bounds, random, cache, 124, -99);
            checkLowerCells(test, reference, generator, bounds, random, cache, -103, -220);
            checkLowerCells(test, reference, generator, bounds, random, cache, 213, 99);
            for (int i = -8; i <= 9; i++) {
                int x = i - 1, z = i >> 1;
                checkColumn(reference, generator, bounds, random, x, z);
                var type = Heightmap.Types.WORLD_SURFACE_WG;
                test.assertTrue(cache.height(ChunkPos.asLong(x, z), type.isOpaque()) != null, "未复用高度");
                test.assertTrue(cache.corner(ChunkPos.asLong(x & ~3, z & ~3)) != null, "未复用角点");
                test.assertTrue(cache.column(ChunkPos.asLong(x, z)) != null, "未复用方块列");
                var first = generator.getBaseColumn(x, z, bounds, random);
                first.setBlock(319, Blocks.GOLD_BLOCK.defaultBlockState());
                test.assertFalse(
                        generator
                                .getBaseColumn(x, z, bounds, random)
                                .getBlock(319)
                                .is(Blocks.GOLD_BLOCK),
                        "返回列共享了可写数组");
                checkColumn(reference, generator, clipped, random, x, z);
            }
            var tasks = new CompletableFuture<?>[4];
            for (int i = 0; i < tasks.length; i++) {
                int n = i;
                tasks[i] = CompletableFuture.runAsync(() -> {
                    for (int k = 0; k < 12; k++)
                        checkColumn(reference, generator, bounds, random, 2000 + (k + n) % 8, -116 + k / 4);
                });
            }
            CompletableFuture.allOf(tasks).join();
        }
        test.succeed();
    }

    private static void checkLowerCells(
            GameTestHelper test,
            NoiseBasedChunkGenerator reference,
            NoiseBasedChunkGenerator generator,
            LevelHeightAccessor bounds,
            RandomState random,
            ColumnCache cache,
            int x,
            int z) {
        long pos = ChunkPos.asLong(x & ~3, z & ~3);
        var expected = reference.getBaseColumn(x, z, bounds, random);
        var original = (ColumnInvoker) generator;
        var top = original.tickstride$iterate(bounds, random, x, z, null, state -> true);
        test.assertTrue(top.orElseThrow() == 320 && cache.corner(pos).length < 49 * 8, "高度查询没有分段采样");
        int[] y = {319};
        var empty = original.tickstride$iterate(bounds, random, x, z, null, state -> {
            test.assertTrue(state == expected.getBlock(y[0]), "分段查询方块不同 Y=" + y[0]);
            y[0]--;
            return false;
        });
        test.assertTrue(empty.isEmpty() && y[0] == -65 && cache.corner(pos).length == 49 * 8, "未补齐低处角点");
        for (int dx : new int[] {0, 4})
            for (int dz : new int[] {0, 4}) {
                boolean used = (dx == 0 || (x & 3) != 0) && (dz == 0 || (z & 3) != 0);
                long corner = ChunkPos.asLong((x & ~3) + dx, (z & ~3) + dz);
                test.assertTrue((cache.corner(corner) != null) == used, "高度查询角点选取错误 " + x + "," + z);
            }
        checkColumn(reference, generator, bounds, random, x, z);
        var noise = cache.take(x & ~3, z & ~3);
        test.assertTrue(noise != null && cache.take(x & ~3, z & ~3) == null, "插值对象未独占");
        cache.release(x & ~3, z & ~3, noise);
        checkColumn(reference, generator, bounds, random, x + 1, z + 1);
        checkColumn(reference, generator, bounds, random, x + 16, z);
        checkColumn(reference, generator, bounds, random, x + 2, z + 2);
    }

    private static void checkColumn(
            NoiseBasedChunkGenerator reference,
            NoiseBasedChunkGenerator generator,
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z) {
        var expected = reference.getBaseColumn(x, z, bounds, random);
        var actual = generator.getBaseColumn(x, z, bounds, random);
        for (int y = bounds.getMinBuildHeight(); y < bounds.getMaxBuildHeight(); y++)
            if (expected.getBlock(y) != actual.getBlock(y)) throw new AssertionError("方块列不同 " + x + "," + y + "," + z);
        for (var type : Heightmap.Types.values()) {
            int height = reference.getBaseHeight(x, z, type, bounds, random);
            if (height != generator.getBaseHeight(x, z, type, bounds, random))
                throw new AssertionError("选址高度不同 " + x + "," + z + " " + type);
        }
    }
}
