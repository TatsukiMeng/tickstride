package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement;

import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.placement.PlacementContext;
import net.minecraft.world.level.levelgen.placement.PlacementFilter;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(PlacementFilter.class)
public interface FilterAccess {
    @Invoker("shouldPlace")
    boolean tickstride$shouldPlace(PlacementContext context, RandomSource random, BlockPos origin);
}
