package io.github.tatsukimeng.tickstride.gametest.worldgen.queries;

import com.google.gson.Gson;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.IntUnaryOperator;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkStatus;
import net.minecraft.world.level.chunk.ProtoChunk;
import net.minecraft.world.level.chunk.UpgradeData;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.ModList;
import org.slf4j.LoggerFactory;

public final class QueryBench {
    private record Sample(int operations, long[] ns, int[] results) {}

    private final Map<String, Sample> samples = new LinkedHashMap<>();

    @SubscribeEvent
    public void tick(TickEvent.ServerTickEvent event) throws IOException {
        if (event.phase != TickEvent.Phase.END || event.getServer().getTickCount() != 20) return;
        var level = event.getServer().overworld();
        String component = System.getProperty("tickstride.queries");
        if (component.equals("all") || component.equals("columns")) columns(level);
        if (component.equals("all") || component.equals("biomes")) biomes(level);
        if (component.equals("all") || component.equals("blocks")) blocks(region(level));
        var mods = new LinkedHashMap<String, String>();
        ModList.get()
                .getMods()
                .forEach(m -> mods.put(m.getModId(), m.getVersion().toString()));
        Files.writeString(
                Path.of("queries.json"),
                new Gson().toJson(Map.of("seed", Long.toString(level.getSeed()), "mods", mods, "samples", samples)));
        LoggerFactory.getLogger("tickstride_tests").info("Tickstride 世界生成采样完成");
    }

    private void columns(ServerLevel level) {
        var source = level.getChunkSource();
        var generator = source.getGenerator();
        var random = source.randomState();
        // 各轮使用不同区域，整列与高度也分区，避免预热把全部坐标变成命中。
        measure("稀疏高度", 128, n -> {
            int sum = 0;
            for (int i = 0; i < 128; i++)
                sum += generator.getBaseHeight(
                        n * 10000 + 37 * i, -45281 + 73 * i, Heightmap.Types.OCEAN_FLOOR_WG, level, random);
            return sum;
        });
        measure("重复高度", 256, n -> {
            int sum = 0;
            for (int i = 0; i < 256; i++)
                sum += generator.getBaseHeight(
                        n * 10000 + (i & 7) * 7,
                        -1200 + (i >> 5) * 11,
                        Heightmap.Types.WORLD_SURFACE_WG,
                        level,
                        random);
            return sum;
        });
        measure("相邻方块列", 256, n -> {
            int sum = 0;
            for (int i = 0; i < 256; i++) {
                var column = generator.getBaseColumn(n * 10000 + (i & 15), -512 + (i >> 4), level, random);
                for (int y = -64; y < 320; y++) if (!column.getBlock(y).isAir()) sum++;
            }
            return sum;
        });
    }

    private void biomes(ServerLevel level) {
        var source = level.getChunkSource();
        var generator = source.getGenerator();
        var random = source.randomState();
        measure("群系范围", 16 * 2197, n -> {
            int sum = 0;
            for (int i = 0; i < 16; i++)
                sum += generator
                        .getBiomeSource()
                        .getBiomesWithin(n * 10000, 32, -1600 + i * 64, 24, random.sampler())
                        .size();
            return sum;
        });
        var region = region(level);
        var pos = new BlockPos.MutableBlockPos();
        measure("连续群系", 1 << 20, n -> {
            int sum = 0;
            for (int i = 0; i < 1 << 20; i++) {
                pos.set(-16 + ((i >> 12) & 15), (i & 255) - 64, -16 + ((i >> 8) & 15));
                if (region.getBiome(pos).isBound()) sum++;
            }
            return sum;
        });
        measure("离散群系", 1 << 20, n -> {
            int sum = 0;
            for (int i = 0; i < 1 << 20; i++) {
                int hash = i * 0x9e3779b9;
                pos.set(-16 + (hash & 15), ((hash >>> 8) & 255) - 64, -16 + (hash >>> 24 & 15));
                if (region.getBiome(pos).isBound()) sum++;
            }
            return sum;
        });
    }

    private void blocks(WorldGenRegion region) {
        var pos = new BlockPos.MutableBlockPos();
        measure("生成区域写入", 1 << 20, n -> {
            int sum = 0;
            for (int i = 0; i < 1 << 20; i++) {
                pos.set(-16 + ((i >> 12) & 15), (i & 255) - 64, -16 + ((i >> 8) & 15));
                var state = ((i ^ (i >> 16)) & 1) == 0 ? Blocks.STONE : Blocks.WATER;
                if (region.setBlock(pos, state.defaultBlockState(), 2)) sum++;
            }
            return sum;
        });
        measure("生成区域读取", 1 << 23, n -> {
            int sum = 0;
            for (int i = 0; i < 1 << 23; i++) {
                pos.set(-16 + ((i >> 12) & 15), (i & 255) - 64, -16 + ((i >> 8) & 15));
                if (region.getBlockState(pos).is(Blocks.STONE)) sum++;
            }
            return sum;
        });

        // 中心是线性表，东侧为哈希表，南侧保留空节。准备数据不计时。
        var east = region.getChunk(0, -1);
        var section = east.getSection(east.getSectionIndex(0));
        for (int i = 0; i < 4096; i++)
            section.setBlockState(i & 15, i >> 8, (i >> 4) & 15, Block.stateById(1 + (i & 31)));
        measure("跨区读取", 1 << 22, n -> {
            int sum = 0;
            for (int i = 0; i < 1 << 22; i++) {
                pos.set((i & 31) - 16, (i >> 5) & 15, ((i >> 9) & 31) - 16);
                if (region.getBlockState(pos).isAir()) sum++;
            }
            return sum;
        });
    }

    static WorldGenRegion region(ServerLevel level) {
        var biomes = level.registryAccess().registryOrThrow(Registries.BIOME);
        var chunks = new ArrayList<ChunkAccess>();
        for (int z = -2; z <= 0; z++)
            for (int x = -2; x <= 0; x++) {
                var chunk = new ProtoChunk(new ChunkPos(x, z), UpgradeData.EMPTY, level, biomes, null);
                chunk.setStatus(ChunkStatus.CARVERS);
                chunks.add(chunk);
            }
        return new WorldGenRegion(level, chunks, ChunkStatus.FEATURES, 1);
    }

    private void measure(String name, int operations, IntUnaryOperator work) {
        work.applyAsInt(-2);
        work.applyAsInt(-1);
        long[] ns = new long[3];
        int[] results = new int[ns.length];
        for (int i = 0; i < ns.length; i++) {
            long start = System.nanoTime();
            results[i] = work.applyAsInt(i);
            ns[i] = System.nanoTime() - start;
        }
        samples.put(name, new Sample(operations, ns, results));
    }
}
