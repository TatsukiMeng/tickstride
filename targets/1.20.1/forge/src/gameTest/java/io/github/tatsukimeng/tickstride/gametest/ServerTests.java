package io.github.tatsukimeng.tickstride.gametest;

import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.RedstoneLampBlock;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.gametest.GameTestHolder;
import net.minecraftforge.gametest.PrefixGameTestTemplate;

@Mod("tickstride_tests")
@GameTestHolder("tickstride_tests")
@PrefixGameTestTemplate(false)
public final class ServerTests {
    public static boolean started;

    public ServerTests() {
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
