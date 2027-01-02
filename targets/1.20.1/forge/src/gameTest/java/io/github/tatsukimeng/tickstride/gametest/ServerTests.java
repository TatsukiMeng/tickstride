package io.github.tatsukimeng.tickstride.gametest;

import io.github.tatsukimeng.tickstride.bridge.BatchCounter;
import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.TraceChecks;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.CellSession;
import io.github.tatsukimeng.tickstride.gametest.worldgen.queries.BiomeChecks;
import io.github.tatsukimeng.tickstride.gametest.worldgen.queries.BlockChecks;
import io.github.tatsukimeng.tickstride.gametest.worldgen.queries.ColumnChecks;
import io.github.tatsukimeng.tickstride.gametest.worldgen.queries.QueryBench;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import io.github.tatsukimeng.tickstride.gametest.worldgen.surface.OverworldLayers;
import java.io.IOException;
import net.minecraft.core.BlockPos;
import net.minecraft.data.worldgen.SurfaceRuleData;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.RedstoneLampBlock;
import net.minecraft.world.level.levelgen.SurfaceRules;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.gametest.GameTestHolder;
import net.minecraftforge.gametest.PrefixGameTestTemplate;

@Mod("tickstride_tests")
@GameTestHolder("tickstride_tests")
@PrefixGameTestTemplate(false)
public final class ServerTests {
    public static boolean started;

    public ServerTests() throws IOException {
        RuntimeSnapshot.write();
        if (Boolean.getBoolean("tickstride.cellSession"))
            MinecraftForge.EVENT_BUS.addListener(new CellSession()::register);
        if (Boolean.getBoolean("tickstride.worldgen")) MinecraftForge.EVENT_BUS.register(new WorldgenRun());
        if (System.getProperty("tickstride.queries") != null) MinecraftForge.EVENT_BUS.register(new QueryBench());
        int ticks = Integer.getInteger("tickstride.ticks", 0);
        if (ticks > 0) {
            MinecraftForge.EVENT_BUS.register(new TickRecorder(ticks, Integer.getInteger("tickstride.warmup", 0)));
        }
    }

    @GameTest(template = "empty")
    public static void serverStarted(GameTestHelper helper) {
        helper.assertTrue(started, "未触发服务端启动注入");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void structureTrace(GameTestHelper helper) throws IOException {
        TraceChecks.check(helper);
    }

    @GameTest(template = "empty")
    public static void terrainColumns(GameTestHelper helper) {
        ColumnChecks.check(helper);
    }

    @GameTest(template = "empty")
    public static void biomePositions(GameTestHelper helper) {
        BiomeChecks.positions(helper);
    }

    @GameTest(template = "empty")
    public static void climateSampling(GameTestHelper helper) {
        BiomeChecks.climate(helper);
    }

    @GameTest(template = "empty")
    public static void regionBlocks(GameTestHelper helper) {
        BlockChecks.check(helper);
    }

    @GameTest(template = "empty")
    public static void batchCounter(GameTestHelper helper) {
        var dir = System.getProperty("tickstride.native");
        var counter = BatchCounter.select(dir);
        long[] samples = {0, 50_000_000, 50_000_001, Long.MAX_VALUE};
        helper.assertTrue(counter.countAbove(samples, 50_000_000) == 2, "慢 Tick 计数不符");
        if (dir != null) org.slf4j.LoggerFactory.getLogger("tickstride_tests").info("Tickstride JNI 批量调用通过");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void surfaceRuleSelection(GameTestHelper helper) {
        var overworld = SurfaceRuleData.overworld();
        var custom = SurfaceRules.sequence(SurfaceRules.state(Blocks.CLAY.defaultBlockState()), overworld);
        helper.assertTrue(OverworldLayers.select(overworld, -64) != overworld, "没有选中默认主世界规则");
        helper.assertTrue(OverworldLayers.select(custom, -64) == custom, "改写了自定义的规则顺序");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void scheduledBlockTick(GameTestHelper helper) {
        var lamp = new BlockPos(1, 2, 1);
        var power = lamp.below();
        helper.setBlock(lamp, Blocks.REDSTONE_LAMP);
        helper.setBlock(power, Blocks.REDSTONE_BLOCK);
        helper.assertBlockProperty(lamp, RedstoneLampBlock.LIT, true);
        helper.setBlock(power, Blocks.AIR);
        helper.assertBlockProperty(lamp, RedstoneLampBlock.LIT, true);
        helper.runAfterDelay(5, () -> {
            helper.assertBlockProperty(lamp, RedstoneLampBlock.LIT, false);
            helper.succeed();
        });
    }
}
