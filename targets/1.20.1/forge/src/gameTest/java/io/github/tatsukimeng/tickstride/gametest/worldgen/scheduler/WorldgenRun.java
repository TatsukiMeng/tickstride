package io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler;

import com.google.gson.Gson;
import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.BranchPlacement;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.FeatureReach;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.OreTrace;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.PlacementTrace;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.TagAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.BaseHeights;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.CellDensity;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.ColumnDensity;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.GradientTable;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.LongAdder;
import jdk.jfr.Event;
import jdk.jfr.Name;
import jdk.jfr.Recording;
import jdk.jfr.StackTrace;
import net.minecraft.Util;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.thread.ProcessorMailbox;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.ModList;
import org.slf4j.LoggerFactory;

public final class WorldgenRun {
    private static final int SIDE = 6;
    private static final boolean SITES = Boolean.getBoolean("tickstride.sites");
    private static final List<ChunkPos> ORIGINS = origins(SITES);

    private enum Phase {
        IDLE,
        WARMUP,
        MEASURE
    }

    private static volatile Phase phase = Phase.IDLE;
    private static final boolean TIMING = Boolean.getBoolean("tickstride.timing");
    private static final String MODE = System.getProperty("tickstride.scheduler", "forge");
    private static final String AQUIFER = System.getProperty("tickstride.aquifer", "vanilla");
    public static final boolean CHECK_AIR = AQUIFER.equals("check");
    public static final boolean AIR = CHECK_AIR || AQUIFER.equals("air");
    private static final LongAdder checkedAirCount = new LongAdder();

    private static final boolean DIRECT = MODE.equals("direct") || MODE.equals("both");
    private static final boolean LAYERS = MODE.equals("layers");
    private static final int LANES = switch (MODE) {
        case "surface2" -> 2;
        case "surface4" -> 4;
        default -> 0;
    };
    private static final boolean PIPELINE = MODE.equals("pipeline");
    private static final boolean SPLIT = PIPELINE || MODE.equals("split");
    private static final boolean SURFACE =
            SPLIT || LANES > 0 || LAYERS || MODE.equals("surface") || MODE.equals("both");

    private static final class SurfaceLanes {
        private static final List<ProcessorMailbox<Runnable>> queues = java.util.stream.IntStream.range(0, LANES)
                .mapToObj(i -> ProcessorMailbox.create(Util.backgroundExecutor(), "tickstride-surface-" + i))
                .toList();
        private static int next;

        // 原版 worldgen 邮箱串行派发，轮转只在这里发生。
        static void submit(Runnable task) {
            queues.get(next).tell(task);
            next = (next + 1) % LANES;
        }
    }

    public static boolean active() {
        return phase != Phase.IDLE;
    }

    public static boolean measuring() {
        return phase == Phase.MEASURE;
    }

    public static boolean air() {
        return AIR && active();
    }

    public static void checkedAir(int count) {
        checkedAirCount.add(count);
    }

    public static boolean layers() {
        return LAYERS && active();
    }

    @Name("tickstride.StageQueue")
    @StackTrace(false)
    public static final class StageQueue extends Event {
        public boolean carving;
    }

    private static final class Carvers {
        // 相邻中心共享起点的 carverBiome 缓存，雕刻之间仍串行。
        static final ProcessorMailbox<Runnable> queue =
                ProcessorMailbox.create(Util.backgroundExecutor(), "tickstride-carvers");
    }

    public static Executor stageExecutor(Executor mailbox, boolean carving) {
        if (!active()) return mailbox;
        Executor dispatch = carving ? carvingExecutor(mailbox) : surfaceExecutor(mailbox);
        if (TIMING || !measuring()) return dispatch;
        return task -> {
            StageQueue sample = new StageQueue();
            sample.carving = carving;
            sample.begin();
            dispatch.execute(() -> {
                sample.commit();
                task.run();
            });
        };
    }

    private static Executor carvingExecutor(Executor mailbox) {
        if (!SPLIT) return mailbox;
        GenerationPath.CARVERS.mark();
        if (PIPELINE) return Carvers.queue::tell;
        return task -> mailbox.execute(() -> Carvers.queue.tell(task));
    }

    private static Executor surfaceExecutor(Executor mailbox) {
        if (!SURFACE) return mailbox;
        GenerationPath.SURFACE.mark();
        if (LANES > 0) return task -> mailbox.execute(() -> SurfaceLanes.submit(task));
        return task -> mailbox.execute(() -> Util.backgroundExecutor().execute(task));
    }

    private final List<Long> elapsed = new ArrayList<>();
    private final List<Long> ready = new ArrayList<>();
    private final Recording recording = TIMING ? null : new Recording();
    private long warmupNs;
    private boolean warmupSurface;
    private int batch;
    private long start;

    @Name("tickstride.NoiseTask")
    @StackTrace(false)
    public static final class NoiseTask extends Event {
        public boolean release;
        public long queueNs;
    }

    public static Executor observe(Executor executor, boolean release) {
        if (!active()) return executor;
        boolean direct = release && DIRECT;
        if (direct) GenerationPath.DIRECT.mark();
        Executor dispatch = direct ? Runnable::run : executor;
        if (TIMING || !measuring()) return dispatch;
        return task -> {
            NoiseTask sample = new NoiseTask();
            sample.release = release;
            sample.begin();
            long queued = System.nanoTime();
            dispatch.execute(() -> {
                sample.queueNs = System.nanoTime() - queued;
                try {
                    task.run();
                } finally {
                    sample.commit();
                }
            });
        };
    }

    static List<ChunkPos> origins(boolean sites) {
        var warmup = new ChunkPos(10000, 10000);
        return sites
                ? List.of(
                        warmup,
                        new ChunkPos(10230, 9994),
                        new ChunkPos(10065, 9993),
                        new ChunkPos(10314, 9987),
                        new ChunkPos(14303, 16348))
                : List.of(
                        warmup,
                        new ChunkPos(10080, 10000),
                        new ChunkPos(10160, 10000),
                        new ChunkPos(10240, 10000),
                        new ChunkPos(10320, 10000));
    }

    static boolean isTarget(ChunkPos pos) {
        for (int i = 1; i < ORIGINS.size(); i++) {
            var start = ORIGINS.get(i);
            int x = pos.x - start.x, z = pos.z - start.z;
            if (x >= 0 && x < SIDE && z >= 0 && z < SIDE) return true;
        }
        return false;
    }

    static List<ChunkPos> targets(ChunkPos start) {
        List<ChunkPos> result = new ArrayList<>(SIDE * SIDE);
        for (int x = 0; x < SIDE; x++) {
            for (int z = 0; z < SIDE; z++) result.add(new ChunkPos(start.x + x, start.z + z));
        }
        return result;
    }

    private List<ChunkPos> current = targets(ORIGINS.get(0));

    @SubscribeEvent
    public void tick(TickEvent.ServerTickEvent event) {
        if (event.phase != TickEvent.Phase.END || event.getServer().getTickCount() < 20) return;
        var server = event.getServer();
        ServerLevel level = server.overworld();
        if (start == 0) {
            level.getGameRules().getRule(GameRules.RULE_RANDOMTICKING).set(0, server);
            level.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(false, server);
            phase = Phase.WARMUP;
        } else {
            for (var pos : current) if (!level.getChunkSource().isPositionTicking(pos.toLong())) return;
            if (batch > 0 && ready.size() < batch) ready.add(System.nanoTime() - start);
            // 强加载等级向外两圈仍要求 FULL，等依赖排空后才切换区域。
            var first = current.get(0);
            for (int x = -2; x < SIDE + 2; x++)
                for (int z = -2; z < SIDE + 2; z++)
                    if (level.getChunkSource().getChunkNow(first.x + x, first.z + z) == null) return;
            if (batch > 0) elapsed.add(System.nanoTime() - start);
            if (batch == 0) beginMeasurement();
            if (++batch == ORIGINS.size()) {
                phase = Phase.IDLE;
                MinecraftForge.EVENT_BUS.unregister(this);
                try {
                    if (recording != null) {
                        try (recording) {
                            recording.stop();
                            recording.dump(Path.of("generation.jfr"));
                        }
                    }
                    finish(level);
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                }
                return;
            }
            current = targets(ORIGINS.get(batch));
        }
        start = System.nanoTime();
        for (var pos : current) level.getChunkSource().updateChunkForced(pos, true);
    }

    private void beginMeasurement() {
        warmupNs = System.nanoTime() - start;
        warmupSurface = GenerationPath.SURFACE.seen();
        GenerationPath.reset();
        checkedAirCount.reset();
        // 预热区域已达 FULL。清掉预热计数，保留缓存。
        if (Boolean.getBoolean("tickstride.sky")) SkyLimit.reset();
        if (NoiseAudit.ENABLED) {
            NoiseAudit.reset();
            CellDensity.reset();
            ColumnDensity.reset();
            BaseHeights.reset();
        }
        if (recording != null) {
            recording.enable("minecraft.ChunkGeneration");
            if (Boolean.getBoolean("tickstride.traceQueries")) recording.enable("tickstride.TerrainQuery");
            if (Boolean.getBoolean("tickstride.structures")) {
                recording.enable("tickstride.StructureAttempt");
                recording.enable("tickstride.StructureStep");
            }
            if (Boolean.getBoolean("tickstride.samples")) {
                recording
                        .enable("jdk.ExecutionSample")
                        .withPeriod(Duration.ofMillis(1))
                        .withStackTrace();
                recording.enable("jdk.GarbageCollection");
            }
            recording.enable(NoiseTask.class);
            recording.enable(StageQueue.class);
            if (Boolean.getBoolean("tickstride.detail")) {
                recording.enable("tickstride.Decoration");
                recording.enable("tickstride.Placement");
                recording.enable("tickstride.Fill");
            }
            recording.start();
        }
        phase = Phase.MEASURE;
    }

    private void finish(ServerLevel level) throws IOException {
        var mods = new TreeMap<String, String>();
        ModList.get()
                .getMods()
                .forEach(mod -> mods.put(mod.getModId(), mod.getVersion().toString()));
        var differences = new TreeMap<String, Integer>();
        for (int i = 0; i < ORIGINS.size(); i++) {
            for (var pos : targets(ORIGINS.get(i))) {
                if (!TIMING && i > 0) TerrainSnapshot.capture(level, pos, differences);
                level.getChunkSource().updateChunkForced(pos, false);
            }
        }
        var evidence = new TreeMap<String, String>();
        if (DIRECT) evidence.put("direct", GenerationPath.DIRECT.result());
        if (SURFACE) evidence.put("surface", GenerationPath.SURFACE.result());
        if (SPLIT) evidence.put("carvers", GenerationPath.CARVERS.result());
        if (LAYERS) evidence.put("layers", GenerationPath.LAYERS.result());
        if (CHECK_AIR) evidence.put("air", checkedAirCount.sum() > 0 ? "hit" : "miss");
        else if (AIR) evidence.put("air", "untracked");
        var experiments = new ArrayList<String>();
        if (Boolean.getBoolean("tickstride.tags")) {
            experiments.add("tags");
            evidence.put("tags", "untracked");
            if (TagAudit.ENABLED) experiments.add(TagAudit.result());
        }
        if (Boolean.getBoolean("tickstride.lazy")) {
            experiments.add("lazy");
            evidence.put("lazy", GenerationPath.LAZY.result());
            if (NoiseAudit.ENABLED) experiments.add(NoiseAudit.reads());
        }
        if (Boolean.getBoolean("tickstride.edges")) {
            experiments.add("edges");
            evidence.put("edges", GenerationPath.EDGES.result());
            if (NoiseAudit.ENABLED) experiments.add(NoiseAudit.edges());
        }
        if (Boolean.getBoolean("tickstride.veins")) {
            experiments.add("veins");
            evidence.put("veins", GenerationPath.VEINS.result());
            if (Boolean.getBoolean("tickstride.audit")) experiments.add(OreTrace.result());
        }
        if (Boolean.getBoolean("tickstride.cells")) {
            experiments.add("cells");
            evidence.put("cells", GenerationPath.CELLS.result());
            if (NoiseAudit.ENABLED) experiments.add(CellDensity.result());
        }
        if (Boolean.getBoolean("tickstride.placement")) {
            experiments.add("placement");
            evidence.put("placement", GenerationPath.PLACEMENT.result());
            if (NoiseAudit.ENABLED) experiments.add(PlacementTrace.result());
        }
        if (Boolean.getBoolean("tickstride.gradient")) {
            experiments.add("gradient");
            evidence.put("gradient", "untracked");
            if (NoiseAudit.ENABLED) experiments.add(GradientTable.result());
        }
        if (Boolean.getBoolean("tickstride.sky")) {
            experiments.add("sky");
            evidence.put("sky", SkyLimit.used() ? "hit" : "miss");
            experiments.add(SkyLimit.result());
        }
        if (Boolean.getBoolean("tickstride.reach")) {
            experiments.add("reach");
            experiments.add(FeatureReach.result());
        }
        if (System.getProperty("tickstride.decoration") != null) {
            experiments.add("装饰调度 " + System.getProperty("tickstride.decoration"));
            evidence.put("decoration", GenerationPath.DECORATION.result());
        }
        if (Boolean.getBoolean("tickstride.bands")) {
            experiments.add("bands");
            evidence.put("bands", GenerationPath.BANDS.result());
            if (NoiseAudit.ENABLED) experiments.add(CellDensity.bands());
        }
        if (Boolean.getBoolean("tickstride.heights")) {
            experiments.add("heights");
            evidence.put("heights", GenerationPath.HEIGHTS.result());
            if (NoiseAudit.ENABLED) experiments.add(BaseHeights.result());
        }
        if (Boolean.getBoolean("tickstride.columns")) {
            experiments.add("columns");
            evidence.put("columns", GenerationPath.COLUMNS.result());
            if (NoiseAudit.ENABLED) experiments.add(ColumnDensity.result());
        }
        if (Boolean.getBoolean("tickstride.flora")) {
            experiments.add("flora");
            evidence.put("flora", GenerationPath.FLORA.result());
            if (NoiseAudit.ENABLED) experiments.add(BranchPlacement.result());
        }
        record Result(
                boolean timing,
                long warmupNs,
                boolean warmupSurface,
                boolean measuredSurface,
                String mode,
                List<String> experiments,
                Map<String, String> evidence,
                String aquifer,
                long checkedAir,
                String seed,
                boolean amplified,
                boolean sites,
                List<Long> batchNs,
                List<Long> readyNs,
                Map<String, String> mods,
                Map<String, Integer> differences) {}
        boolean amplified = level.getChunkSource().getGenerator() instanceof NoiseBasedChunkGenerator generator
                && generator.stable(NoiseGeneratorSettings.AMPLIFIED);
        Files.writeString(
                Path.of("worldgen.json"),
                new Gson()
                        .toJson(new Result(
                                TIMING,
                                warmupNs,
                                warmupSurface,
                                GenerationPath.SURFACE.seen(),
                                MODE,
                                experiments,
                                evidence,
                                AQUIFER,
                                checkedAirCount.sum(),
                                Long.toString(level.getSeed()),
                                amplified,
                                SITES,
                                elapsed,
                                ready,
                                mods,
                                differences)));
        LoggerFactory.getLogger("tickstride_tests").info("Tickstride 世界生成采样完成");
    }
}
