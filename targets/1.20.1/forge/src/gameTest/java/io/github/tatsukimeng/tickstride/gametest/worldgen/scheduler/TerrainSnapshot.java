package io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtIo;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.storage.ChunkSerializer;
import net.minecraft.world.level.levelgen.Heightmap;

public final class TerrainSnapshot {
    private static final boolean NOISE = Boolean.getBoolean("tickstride.verifyNoise");
    private static final Map<ChunkPos, CompoundTag> FILLS = new ConcurrentHashMap<>();
    private static final boolean VERIFY = Boolean.getBoolean("tickstride.verifySurface");
    private static final boolean CARVING = Boolean.getBoolean("tickstride.verifyCarvers");
    private static final Map<ChunkPos, int[]> CARVERS = new ConcurrentHashMap<>();
    private static final Map<ChunkPos, int[]> SURFACES = new ConcurrentHashMap<>();

    public static void afterFill(ChunkAccess chunk) {
        if (!NOISE || !WorldgenRun.isTarget(chunk.getPos())) return;
        var fill = new CompoundTag();
        fill.putIntArray("noise", blocks(chunk));
        var heights = new CompoundTag();
        for (var entry : chunk.getHeightmaps()) {
            if (entry.getKey() == Heightmap.Types.WORLD_SURFACE_WG || entry.getKey() == Heightmap.Types.OCEAN_FLOOR_WG)
                heights.putLongArray(
                        entry.getKey().name(), entry.getValue().getRawData().clone());
        }
        fill.put("noiseHeights", heights);
        var positions = new CompoundTag();
        var sections = chunk.getPostProcessing();
        for (int i = 0; i < sections.length; i++) {
            var list = sections[i];
            if (list == null || list.isEmpty()) continue;
            int[] offsets = new int[list.size()];
            for (int j = 0; j < offsets.length; j++) offsets[j] = list.getShort(j);
            positions.putIntArray(Integer.toString(i), offsets);
        }
        fill.put("noisePost", positions);
        FILLS.put(chunk.getPos(), fill);
    }

    public static void afterSurface(ChunkAccess chunk) {
        if (VERIFY && WorldgenRun.isTarget(chunk.getPos())) SURFACES.put(chunk.getPos(), blocks(chunk));
    }

    public static void afterCarvers(ChunkAccess chunk) {
        if (CARVING && WorldgenRun.isTarget(chunk.getPos())) CARVERS.put(chunk.getPos(), blocks(chunk));
    }

    private static int[] blocks(ChunkAccess chunk) {
        // 逐格解码，排除调色板内部编号差异。
        int[] result = new int[chunk.getHeight() * 256];
        int index = 0;
        for (var section : chunk.getSections())
            for (int y = 0; y < 16; y++)
                for (int z = 0; z < 16; z++)
                    for (int x = 0; x < 16; x++) result[index++] = Block.getId(section.getBlockState(x, y, z));
        return result;
    }

    private TerrainSnapshot() {}

    static void capture(ServerLevel level, ChunkPos pos, Map<String, Integer> differences) throws IOException {
        var chunk = level.getChunk(pos.x, pos.z);
        var saved = ChunkSerializer.write(level, chunk);
        var snapshot = NOISE ? FILLS.remove(pos) : new CompoundTag();
        if (snapshot == null) throw new IllegalStateException("未采到噪声填充结果 " + pos);
        for (String field : List.of("Heightmaps", "structures", "block_entities"))
            snapshot.put(field, saved.get(field));
        if (VERIFY) {
            int[] surface = SURFACES.remove(pos);
            if (surface == null) throw new IllegalStateException("未采到地表生成结果 " + pos);
            snapshot.putIntArray("surface", surface);
        }
        if (CARVING) {
            int[] carved = CARVERS.remove(pos);
            if (carved == null) throw new IllegalStateException("未采到雕刻结果 " + pos);
            snapshot.putIntArray("carvers", carved);
        }
        int[] blocks = blocks(chunk);
        StringBuilder biomes = new StringBuilder();
        for (var section : chunk.getSections()) {
            for (int y = 0; y < 4; y++)
                for (int z = 0; z < 4; z++)
                    for (int x = 0; x < 4; x++)
                        biomes.append(section.getNoiseBiome(x, y, z)
                                        .unwrapKey()
                                        .orElseThrow()
                                        .location())
                                .append('\n');
        }
        snapshot.putIntArray("blocks", blocks);
        snapshot.putString("biomes", biomes.toString());
        String name = pos.x + "-" + pos.z + ".nbt";
        NbtIo.writeCompressed(snapshot, Path.of(name).toFile());
        String reference = System.getProperty("tickstride.reference");
        if (reference == null) return;
        var expected = NbtIo.readCompressed(Path.of(reference, name).toFile());
        if (NOISE && !expected.contains("noise")) throw new IllegalArgumentException("基准缺少 --verify-noise 结果");
        if (VERIFY && !expected.contains("surface")) throw new IllegalArgumentException("基准缺少 --verify-surface 结果");
        if (CARVING && !expected.contains("carvers")) throw new IllegalArgumentException("基准缺少 --verify-carvers 结果");
        int[] original = expected.getIntArray("blocks");
        for (int i = 0; i < blocks.length; i++) {
            if (blocks[i] != original[i]) {
                String before = Block.stateById(original[i]).toString();
                String after = Block.stateById(blocks[i]).toString();
                differences.merge("block:" + before + " -> " + after, 1, Integer::sum);
            }
        }
        for (String field : snapshot.getAllKeys())
            if (!snapshot.get(field).equals(expected.get(field))) differences.merge(field, 1, Integer::sum);
    }
}
