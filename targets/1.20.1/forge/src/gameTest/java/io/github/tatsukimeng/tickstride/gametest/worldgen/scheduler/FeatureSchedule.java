package io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import it.unimi.dsi.fastutil.longs.Long2ObjectOpenHashMap;
import java.util.ArrayList;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import net.minecraft.Util;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkStatus;

public final class FeatureSchedule {
    private static final boolean SERIAL = "serial".equals(System.getProperty("tickstride.decoration"));
    private final Long2ObjectOpenHashMap<CompletableFuture<?>> decor = new Long2ObjectOpenHashMap<>();
    private final Long2ObjectOpenHashMap<CompletableFuture<?>> init = new Long2ObjectOpenHashMap<>();
    private final Long2ObjectOpenHashMap<CompletableFuture<?>> lights = new Long2ObjectOpenHashMap<>();
    private CompletableFuture<?> priorStructure;

    // 三种状态都从同一 worldgen 邮箱进入。只有它读写依赖表，后台执行器只持有本次任务。
    public <T> CompletableFuture<T> submit(ChunkStatus stage, ChunkAccess center, Supplier<CompletableFuture<T>> work) {
        var pos = center.getPos();
        boolean feature = stage == ChunkStatus.FEATURES;
        boolean structure = feature && (SERIAL || center.hasAnyStructureReferences());
        var wait = new ArrayList<CompletableFuture<?>>();
        if (feature) {
            GenerationPath.DECORATION.mark();
            if (!SERIAL) collect(wait, decor, pos, 2);
            collect(wait, init, pos, 1);
            collect(wait, lights, pos, 2);
            if (structure && priorStructure != null && !priorStructure.isDone()) wait.add(priorStructure);
        } else collect(wait, decor, pos, stage == ChunkStatus.INITIALIZE_LIGHT ? 1 : 2);
        var pending = feature ? decor : stage == ChunkStatus.INITIALIZE_LIGHT ? init : lights;
        CompletableFuture<T> result;
        if (!feature && wait.isEmpty()) result = work.get();
        else
            result = CompletableFuture.allOf(wait.toArray(CompletableFuture<?>[]::new))
                    .thenComposeAsync(ignored -> work.get(), Util.backgroundExecutor());
        pending.put(pos.toLong(), result);
        if (structure) priorStructure = result;
        return result;
    }

    private static void collect(
            ArrayList<CompletableFuture<?>> wait,
            Long2ObjectOpenHashMap<CompletableFuture<?>> tasks,
            ChunkPos pos,
            int radius) {
        for (int x = pos.x - radius; x <= pos.x + radius; x++)
            for (int z = pos.z - radius; z <= pos.z + radius; z++) {
                var task = tasks.get(ChunkPos.asLong(x, z));
                if (task != null && !task.isDone()) wait.add(task);
            }
    }
}
