package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement;

import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.placement.RepeatingPlacement;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(RepeatingPlacement.class)
public interface CountAccess {
    @Invoker("count")
    int tickstride$count(RandomSource random, BlockPos origin);
}
