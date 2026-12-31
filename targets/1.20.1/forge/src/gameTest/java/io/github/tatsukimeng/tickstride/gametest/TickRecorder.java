package io.github.tatsukimeng.tickstride.gametest;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.TreeMap;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.ModList;
import org.slf4j.LoggerFactory;

public final class TickRecorder {
    private final int warmup;
    private final long[] starts;
    private final long[] durations;
    private int index;
    private long initialGameTime;

    TickRecorder(int ticks, int warmup) {
        this.warmup = warmup;
        starts = new long[ticks];
        durations = new long[ticks];
    }

    @SubscribeEvent
    public void record(TickEvent.ServerTickEvent event) {
        var server = event.getServer();
        if (event.phase == TickEvent.Phase.START) {
            if (server.getTickCount() == 0) initialGameTime = server.overworld().getGameTime();
            if (server.getTickCount() >= warmup) starts[index] = System.nanoTime();
            return;
        }
        int tick = server.getTickCount();
        if (tick <= warmup) return;
        // tickServer 在 END 之前已写入当前槽位，直接取游戏内部计时。
        durations[index++] = server.tickTimes[tick % server.tickTimes.length];
        if (index == durations.length) {
            MinecraftForge.EVENT_BUS.unregister(this);
            write(tick, server.overworld().getSeed());
        }
    }

    private void write(int lastTick, long seed) {
        var mods = new TreeMap<String, String>();
        ModList.get()
                .getMods()
                .forEach(mod -> mods.put(mod.getModId(), mod.getVersion().toString()));
        var data = new JsonObject();
        var gson = new Gson();
        data.addProperty("seed", Long.toString(seed));
        data.addProperty("initialGameTime", initialGameTime);
        data.addProperty("lastTick", lastTick);
        data.addProperty("java", System.getProperty("java.runtime.version"));
        data.add("mods", gson.toJsonTree(mods));
        for (int i = starts.length - 1; i >= 0; i--) starts[i] -= starts[0];
        data.add("startNs", gson.toJsonTree(starts));
        data.add("durationNs", gson.toJsonTree(durations));
        try (var writer = Files.newBufferedWriter(Path.of("ticks.json"))) {
            gson.toJson(data, writer);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        LoggerFactory.getLogger("tickstride_tests").info("Tickstride 逐 Tick 采样完成");
    }
}
