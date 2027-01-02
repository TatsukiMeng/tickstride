package io.github.tatsukimeng.tickstride.gametest.worldgen.detail;

import java.io.IOException;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.stream.Stream;
import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordingFile;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.biome.FixedBiomeSource;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.chunk.ProtoChunk;
import net.minecraft.world.level.chunk.UpgradeData;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.structure.BuiltinStructures;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadType;

public final class TraceChecks {
    private TraceChecks() {}

    public static void check(GameTestHelper test) throws IOException {
        var level = test.getLevel();
        var access = level.registryAccess();
        var biomes = access.registryOrThrow(Registries.BIOME);
        var source = new FixedBiomeSource(biomes.getHolderOrThrow(Biomes.PLAINS));
        var settings =
                access.registryOrThrow(Registries.NOISE_SETTINGS).getHolderOrThrow(NoiseGeneratorSettings.OVERWORLD);
        var generator = new NoiseBasedChunkGenerator(source, settings);
        var random = RandomState.create(settings.value(), access.lookupOrThrow(Registries.NOISE), 42);
        var structure = access.registryOrThrow(Registries.STRUCTURE).getHolderOrThrow(BuiltinStructures.MINESHAFT);
        var placement = new RandomSpreadStructurePlacement(1, 0, RandomSpreadType.LINEAR, 0);
        var state = ChunkGeneratorStructureState.createForFlat(
                random, 42, source, Stream.of(Holder.direct(new StructureSet(structure, placement))));
        var chunk = new ProtoChunk(new ChunkPos(0, 0), UpgradeData.EMPTY, level, biomes, null);
        var path = Path.of("trace-check.jfr");
        try (var recording = new Recording()) {
            recording.enable("tickstride.TerrainQuery");
            recording.enable("tickstride.StructureAttempt");
            recording.enable("tickstride.StructureStep");
            recording.start();
            generator.getBaseHeight(-3, 9, Heightmap.Types.OCEAN_FLOOR_WG, level, random);
            generator.getBaseColumn(-3, 9, level, random);
            generator.createStructures(access, state, level.structureManager(), chunk, level.getStructureManager());
            recording.stop();
            recording.dump(path);
        }
        var methods = new HashSet<String>();
        var queries = new HashSet<String>();
        int pieces = 0;
        for (var event : RecordingFile.readAllEvents(path)) {
            switch (event.getEventType().getName()) {
                case "tickstride.StructureStep" -> {
                    test.assertTrue(
                            event.getLong("selfNs") >= 0 && event.getLong("selfNs") <= event.getLong("totalNs"),
                            "结构计时嵌套错误");
                    methods.add(event.getString("method"));
                }
                case "tickstride.TerrainQuery" -> {
                    if (event.getInt("x") == -3 && event.getInt("z") == 9) queries.add(event.getString("kind"));
                }
                case "tickstride.StructureAttempt" -> {
                    if (event.getString("id").equals("minecraft:mineshaft") && event.getBoolean("success"))
                        pieces = event.getInt("pieces");
                }
            }
        }
        test.assertTrue(queries.contains("col") && queries.contains("OCEAN_FLOOR_WG"), "缺少高度或整列事件 " + queries);
        test.assertTrue(
                methods.contains("Structure.findValidGenerationPoint")
                        && methods.contains("GenerationStub.getPiecesBuilder"),
                "缺少选址或部件事件 " + methods);
        test.assertTrue(
                pieces > 0
                        && pieces
                                == chunk.getStartForStructure(structure.value())
                                        .getPieces()
                                        .size(),
                "起点部件数不符");
        test.succeed();
    }
}
