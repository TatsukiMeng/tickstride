package io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler;

import com.google.gson.Gson;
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
    private static final int BATCHES = 5;

    private enum Phase {
        IDLE,
        WARMUP,
        MEASURE
    }

    private static volatile Phase phase = Phase.IDLE;
    private static final boolean TIMING = Boolean.getBoolean("tickstride.timing");
    private static volatile boolean dispatched;
    private static final String MODE = System.getProperty("tickstride.scheduler", "forge");
    private static final String AQUIFER = System.getProperty("tickstride.aquifer", "vanilla");
    public static final boolean CHECK_AIR = AQUIFER.equals("check");
    public static final boolean AIR = CHECK_AIR || AQUIFER.equals("air");
    private static final LongAdder checkedAirCount = new LongAdder();

    private static final boolean DIRECT = MODE.equals("direct") || MODE.equals("both");
    private static final boolean LAYERS = MODE.equals("layers");
    private static volatile boolean usedLayers;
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

    public static void usedLayers() {
        if (!usedLayers) usedLayers = true;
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
        if (PIPELINE) return Carvers.queue::tell;
        return task -> mailbox.execute(() -> Carvers.queue.tell(task));
    }

    private static Executor surfaceExecutor(Executor mailbox) {
        if (!SURFACE) return mailbox;
        if (!dispatched) dispatched = true;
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
        Executor dispatch = release && DIRECT ? Runnable::run : executor;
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

    static boolean isTarget(ChunkPos pos) {
        int dx = pos.x - 10000;
        return dx >= 80 && dx < 80 * BATCHES && dx % 80 < SIDE && pos.z >= 10000 && pos.z < 10000 + SIDE;
    }

    private static List<ChunkPos> targets(int batch) {
        List<ChunkPos> result = new ArrayList<>();
        for (int x = 0; x < SIDE; x++) {
            for (int z = 0; z < SIDE; z++) result.add(new ChunkPos(10000 + 80 * batch + x, 10000 + z));
        }
        return result;
    }

    private List<ChunkPos> current = targets(0);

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
            if (++batch == BATCHES) {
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
            current = targets(batch);
        }
        start = System.nanoTime();
        for (var pos : current) level.getChunkSource().updateChunkForced(pos, true);
    }

    private void beginMeasurement() {
        warmupNs = System.nanoTime() - start;
        warmupSurface = dispatched;
        dispatched = false;
        usedLayers = false;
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
        if (CHECK_AIR && checkedAirCount.sum() == 0) throw new IllegalStateException("未核对含水层空气判定");
        if (LAYERS && !usedLayers) throw new IllegalStateException("未命中主世界地表规则");
        if (SURFACE && !dispatched) throw new IllegalStateException("SURFACE 调度注入未生效");
        var mods = new TreeMap<String, String>();
        ModList.get()
                .getMods()
                .forEach(mod -> mods.put(mod.getModId(), mod.getVersion().toString()));
        var differences = new TreeMap<String, Integer>();
        for (int i = 0; i < BATCHES; i++) {
            for (var pos : targets(i)) {
                if (!TIMING && i > 0) TerrainSnapshot.capture(level, pos, differences);
                level.getChunkSource().updateChunkForced(pos, false);
            }
        }
        var experiments = new ArrayList<String>();
        if (Boolean.getBoolean("tickstride.tags")) {
            experiments.add("tags");
            if (TagAudit.ENABLED) experiments.add(TagAudit.result());
        }
        if (Boolean.getBoolean("tickstride.lazy")) {
            experiments.add("lazy");
            if (NoiseAudit.ENABLED) experiments.add(NoiseAudit.reads());
        }
        if (Boolean.getBoolean("tickstride.edges")) {
            experiments.add("edges");
            if (NoiseAudit.ENABLED) experiments.add(NoiseAudit.edges());
        }
        if (Boolean.getBoolean("tickstride.veins")) {
            experiments.add("veins");
            if (Boolean.getBoolean("tickstride.audit")) experiments.add(OreTrace.result());
        }
        if (Boolean.getBoolean("tickstride.cells")) {
            experiments.add("cells");
            if (NoiseAudit.ENABLED) experiments.add(CellDensity.result());
        }
        if (Boolean.getBoolean("tickstride.placement")) {
            experiments.add("placement");
            if (NoiseAudit.ENABLED) experiments.add(PlacementTrace.result());
        }
        if (Boolean.getBoolean("tickstride.gradient")) {
            experiments.add("gradient");
            if (NoiseAudit.ENABLED) experiments.add(GradientTable.result());
        }
        if (Boolean.getBoolean("tickstride.sky")) {
            experiments.add("sky");
            experiments.add(SkyLimit.result());
        }
        if (Boolean.getBoolean("tickstride.reach")) {
            experiments.add("reach");
            experiments.add(FeatureReach.result());
        }
        if (System.getProperty("tickstride.decoration") != null)
            experiments.add("装饰调度 " + System.getProperty("tickstride.decoration"));
        if (Boolean.getBoolean("tickstride.bands")) {
            experiments.add("bands");
            if (NoiseAudit.ENABLED) experiments.add(CellDensity.bands());
        }
        if (Boolean.getBoolean("tickstride.heights")) {
            experiments.add("heights");
            if (NoiseAudit.ENABLED) experiments.add(BaseHeights.result());
        }
        if (Boolean.getBoolean("tickstride.columns")) {
            experiments.add("columns");
            if (NoiseAudit.ENABLED) experiments.add(ColumnDensity.result());
        }
        if (Boolean.getBoolean("tickstride.flora")) {
            experiments.add("flora");
            if (NoiseAudit.ENABLED) experiments.add(BranchPlacement.result());
        }
        record Result(
                boolean timing,
                long warmupNs,
                boolean warmupSurface,
                boolean measuredSurface,
                String mode,
                List<String> experiments,
                String aquifer,
                long checkedAir,
                String seed,
                boolean amplified,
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
                                dispatched,
                                MODE,
                                experiments,
                                AQUIFER,
                                checkedAirCount.sum(),
                                Long.toString(level.getSeed()),
                                amplified,
                                elapsed,
                                ready,
                                mods,
                                differences)));
        LoggerFactory.getLogger("tickstride_tests").info("Tickstride 世界生成采样完成");
    }
}
