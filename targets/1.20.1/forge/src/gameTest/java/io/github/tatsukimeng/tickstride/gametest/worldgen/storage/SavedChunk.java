package io.github.tatsukimeng.tickstride.gametest.worldgen.storage;

import java.io.DataInputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtIo;
import net.minecraft.nbt.Tag;
import net.minecraft.util.SimpleBitStorage;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.chunk.storage.RegionFileVersion;

// RegionFile 会以可写模式打开并整理区域头。离线读取只定位需要的扇区。
final class SavedChunk {
    private SavedChunk() {}

    static CompoundTag read(String directory, ChunkPos pos) throws IOException {
        Path region = Path.of(directory, "world", "region");
        Path path = region.resolve("r." + (pos.x >> 5) + "." + (pos.z >> 5) + ".mca");
        try (var file = new RandomAccessFile(path.toFile(), "r")) {
            file.seek(4L * ((pos.x & 31) + 32 * (pos.z & 31)));
            int sector = file.readInt() >>> 8;
            if (sector == 0) throw new IOException("存档缺少区块 " + pos + " " + path);
            file.seek(4096L * sector + 4);
            int compression = file.readUnsignedByte();
            var format = RegionFileVersion.fromId(compression & 127);
            if (format == null) throw new IOException("未知区块压缩格式 " + compression + " " + path);
            try (var bytes = (compression & 128) == 0
                            ? new FileInputStream(file.getFD())
                            : Files.newInputStream(region.resolve("c." + pos.x + "." + pos.z + ".mcc"));
                    var in = new DataInputStream(format.wrap(bytes))) {
                var nbt = NbtIo.read(in);
                String status = nbt.getString("Status");
                if (nbt.getInt("xPos") != pos.x
                        || nbt.getInt("zPos") != pos.z
                        || !(status.equals("minecraft:full") || status.equals("full")))
                    throw new IOException("需要保存完成的 FULL 区块 " + pos + "，读到 " + status + " " + path);
                return nbt;
            }
        }
    }

    static String block(CompoundTag chunk, int x, int y, int z) {
        for (var tag : chunk.getList("sections", Tag.TAG_COMPOUND)) {
            var section = (CompoundTag) tag;
            if (section.getByte("Y") != (y >> 4)) continue;
            var states = section.getCompound("block_states");
            var palette = states.getList("palette", Tag.TAG_COMPOUND);
            if (palette.isEmpty()) break;
            int key = 0;
            if (palette.size() > 1) {
                int bits = Math.max(4, 32 - Integer.numberOfLeadingZeros(palette.size() - 1));
                var data = new SimpleBitStorage(bits, 4096, states.getLongArray("data"));
                key = data.get((y & 15) << 8 | (z & 15) << 4 | (x & 15));
            }
            var block = palette.getCompound(key);
            var props = block.getCompound("Properties");
            String name = block.getString("Name");
            if (props.isEmpty()) return name;
            return name
                    + props.getAllKeys().stream()
                            .sorted()
                            .map(k -> k + "=" + props.getString(k))
                            .collect(java.util.stream.Collectors.joining(",", "[", "]"));
        }
        throw new IllegalArgumentException("方块不在存档高度范围内 " + x + "," + y + "," + z);
    }
}
