package io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler;

import com.google.gson.Gson;
import io.github.tatsukimeng.tickstride.bench.BlockDifferences;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtIo;
import net.minecraft.world.level.ChunkPos;

public final class SnapshotDiff {
    private record Input(String candidate, List<String> baselines, boolean sites) {}

    private static final class Coverage {
        int checked;
        int changed;
    }

    private final Map<String, Coverage> fields = new TreeMap<>();
    private int chunks;
    private int differences;
    private int remaining;
    private int variable;

    private static CompoundTag read(String directory, String name) throws IOException {
        Path file = Path.of(directory, name);
        var snapshot = NbtIo.readCompressed(file.toFile());
        if (snapshot.getIntArray("blocks").length != 384 * 256) throw new IOException("需要 384 格主世界方块快照 " + file);
        return snapshot;
    }

    private void compare(Input input, ChunkPos pos, BufferedWriter rows) throws IOException {
        String name = pos.x + "-" + pos.z + ".nbt";
        var candidate = read(input.candidate(), name);
        var reference = read(input.baselines().get(0), name);
        int[] before = reference.getIntArray("blocks");
        int[] after = candidate.getIntArray("blocks");
        var diff = new BlockDifferences(before, after);
        for (String field : candidate.getAllKeys()) {
            if (!reference.contains(field)) continue;
            var coverage = fields.computeIfAbsent(field, k -> new Coverage());
            coverage.checked++;
            if (field.equals("blocks")
                    ? diff.total() > 0
                    : !candidate.get(field).equals(reference.get(field))) coverage.changed++;
        }
        chunks++;
        differences += diff.total();
        for (int i = 1; i < input.baselines().size() && diff.next(0) >= 0; i++) {
            diff.observe(read(input.baselines().get(i), name).getIntArray("blocks"));
        }
        for (int i = diff.next(0); i >= 0; i = diff.next(i + 1)) {
            int x = pos.getMinBlockX() + (i & 15);
            int y = (i >> 8) - 64;
            int z = pos.getMinBlockZ() + ((i >> 4) & 15);
            rows.write(x + "\t" + y + "\t" + z + "\t" + before[i] + "\t" + after[i] + "\t" + diff.variable(i) + "\n");
            remaining++;
            if (diff.variable(i)) variable++;
        }
    }

    public static void main(String[] args) throws IOException {
        var gson = new Gson();
        Path batch = Path.of("batch.json");
        if (Files.exists(batch)) {
            for (String dir : gson.fromJson(Files.readString(batch), String[].class)) run(gson, Path.of(dir));
        } else run(gson, Path.of("."));
    }

    private static void run(Gson gson, Path dir) throws IOException {
        var input = gson.fromJson(Files.readString(dir.resolve("inputs.json")), Input.class);
        var report = new SnapshotDiff();
        try (var rows = Files.newBufferedWriter(dir.resolve("remaining.tsv"))) {
            rows.write("x\ty\tz\tprimary\tcandidate\tvariable\n");
            var origins = WorldgenRun.origins(input.sites());
            for (int i = 1; i < origins.size(); i++)
                for (var pos : WorldgenRun.targets(origins.get(i))) report.compare(input, pos, rows);
        }
        Files.writeString(dir.resolve("summary.json"), gson.toJson(report));
    }
}
