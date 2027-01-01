package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.columns;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.ColumnDensity;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.function.Predicate;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.RandomState;
import org.apache.commons.lang3.mutable.MutableObject;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(NoiseBasedChunkGenerator.class)
abstract class ColumnMixin {
    @Redirect(
            method = "iterateNoiseColumn",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Lnet/minecraft/world/level/levelgen/NoiseChunk;initializeForFirstCellX()V"))
    private void tickstride$start(
            NoiseChunk noise,
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop) {
        if (WorldgenRun.measuring()) ((ColumnDensity.Owner) noise).tickstride$column(x, z);
        noise.initializeForFirstCellX();
    }
}
