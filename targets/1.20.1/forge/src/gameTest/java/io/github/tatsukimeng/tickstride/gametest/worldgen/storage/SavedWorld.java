package io.github.tatsukimeng.tickstride.gametest.worldgen.storage;

import com.google.gson.Gson;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.TreeSet;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.world.level.ChunkPos;

public final class SavedWorld {
    private record Area(int x, int z) {}

    private record Input(List<String> directories, List<Area> areas, int side, List<int[]> points, String structure) {}

    private record Start(String id, int x, int z, int pieces, String nbt) {}

    private record Reference(String id, int x, int z, int startX, int startZ) {}

    private record Entity(String id, String loot, String seed) {}

    private record Block(int x, int y, int z, String state, String entity) {}

    private static final class Inventory {
        int full;
        final List<Start> starts = new ArrayList<>();
        final List<Reference> references = new ArrayList<>();
        final Map<String, Entity> entities = new TreeMap<>();
        final List<Block> points = new ArrayList<>();

        void add(ChunkPos pos, CompoundTag chunk, String filter) {
            full++;
            var structures = chunk.getCompound("structures");
            var startsTag = structures.getCompound("starts");
            for (String id : startsTag.getAllKeys()) {
                var start = startsTag.getCompound(id);
                if (start.getString("id").equals("INVALID")) continue;
                starts.add(new Start(
                        id,
                        pos.x,
                        pos.z,
                        start.getList("Children", Tag.TAG_COMPOUND).size(),
                        id.equals(filter) ? start.toString() : null));
            }
            var refs = structures.getCompound("References");
            for (String id : refs.getAllKeys()) {
                long[] packed = refs.getLongArray(id);
                // 引用来自 LongSet，重进可以改变遍历顺序。
                Arrays.sort(packed);
                for (long key : packed)
                    references.add(new Reference(id, pos.x, pos.z, ChunkPos.getX(key), ChunkPos.getZ(key)));
            }
            for (Tag tag : chunk.getList("block_entities", Tag.TAG_COMPOUND)) {
                var block = (CompoundTag) tag;
                String key = block.getInt("x") + "," + block.getInt("y") + "," + block.getInt("z");
                String loot = block.getString("LootTable");
                entities.put(
                        key,
                        new Entity(
                                block.getString("id"),
                                loot.isEmpty() ? null : loot,
                                loot.isEmpty() ? null : Long.toString(block.getLong("LootTableSeed"))));
            }
        }

        void point(CompoundTag chunk, int x, int y, int z) {
            String entity = null;
            for (Tag tag : chunk.getList("block_entities", Tag.TAG_COMPOUND)) {
                var block = (CompoundTag) tag;
                if (block.getInt("x") == x && block.getInt("y") == y && block.getInt("z") == z)
                    entity = block.toString();
            }
            points.add(new Block(x, y, z, SavedChunk.block(chunk, x, y, z), entity));
        }
    }

    private final List<Inventory> worlds = new ArrayList<>();
    private final List<String> heightmaps = new ArrayList<>();
    private final List<String> structures = new ArrayList<>();
    private final List<String> pieceMaxY = new ArrayList<>();

    private void compare(String path, Tag a, Tag b) {
        if (Objects.equals(a, b)) return;
        if (a instanceof CompoundTag left && b instanceof CompoundTag right) {
            var keys = new TreeSet<>(left.getAllKeys());
            keys.addAll(right.getAllKeys());
            for (String key : keys) {
                if (key.equals("BB") && path.contains("/Children/") && left.contains("pool_element")) {
                    int[] before = left.getIntArray(key), after = right.getIntArray(key);
                    if (before.length == 6 && after.length == 6 && before[4] != after[4]) {
                        int previous = before[4];
                        int[] copy = before.clone();
                        copy[4] = after[4];
                        if (Arrays.equals(copy, after)) {
                            pieceMaxY.add(path + "/BB " + previous + " → " + after[4]);
                            continue;
                        }
                    }
                }
                compare(path + "/" + key, left.get(key), right.get(key));
            }
        } else if (a instanceof ListTag left && b instanceof ListTag right && left.size() == right.size()) {
            for (int i = 0; i < left.size(); i++) compare(path + "/" + i, left.get(i), right.get(i));
        } else structures.add(path);
    }

    private void inspect(Input input) throws IOException {
        for (String dir : input.directories()) worlds.add(new Inventory());
        for (var area : input.areas()) {
            for (int dx = 0; dx < input.side(); dx++) {
                for (int dz = 0; dz < input.side(); dz++) {
                    var pos = new ChunkPos(area.x() + dx, area.z() + dz);
                    var first = SavedChunk.read(input.directories().get(0), pos);
                    for (int i = 0; i < worlds.size(); i++) {
                        var chunk = i == 0
                                ? first
                                : SavedChunk.read(input.directories().get(i), pos);
                        var world = worlds.get(i);
                        world.add(pos, chunk, input.structure());
                        if (dx == 2 && dz == 2) {
                            for (int y : new int[] {-25, 7, 39})
                                world.point(chunk, pos.getMinBlockX() + 8, y, pos.getMinBlockZ() + 8);
                        }
                        if (i == 0) continue;
                        if (!first.getCompound("Heightmaps").equals(chunk.getCompound("Heightmaps")))
                            heightmaps.add(pos.toString());
                        compare(pos.toString(), first.get("structures"), chunk.get("structures"));
                    }
                }
            }
        }
        for (int[] p : input.points()) {
            for (int i = 0; i < worlds.size(); i++) {
                var pos = new ChunkPos(p[0] >> 4, p[2] >> 4);
                worlds.get(i).point(SavedChunk.read(input.directories().get(i), pos), p[0], p[1], p[2]);
            }
        }
    }

    public static void main(String[] args) throws IOException {
        var gson = new Gson();
        var report = new SavedWorld();
        report.inspect(gson.fromJson(Files.readString(Path.of("inputs.json")), Input.class));
        Files.writeString(Path.of("summary.json"), gson.toJson(report));
    }
}
