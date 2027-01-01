package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.heights;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.BaseHeights;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.OptionalInt;
import java.util.function.Predicate;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;
import org.apache.commons.lang3.mutable.MutableObject;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Invoker;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(NoiseBasedChunkGenerator.class)
abstract class BaseHeightMixin {
    @Unique
    private final BaseHeights tickstride$heights = new BaseHeights();

    @Invoker("iterateNoiseColumn")
    abstract OptionalInt tickstride$original(
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop);

    @Redirect(
            method = "getBaseHeight",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/NoiseBasedChunkGenerator;iterateNoiseColumn(Lnet/minecraft/world/level/LevelHeightAccessor;Lnet/minecraft/world/level/levelgen/RandomState;IILorg/apache/commons/lang3/mutable/MutableObject;Ljava/util/function/Predicate;)Ljava/util/OptionalInt;"))
    private OptionalInt tickstride$height(
            NoiseBasedChunkGenerator generator,
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop) {
        if (!WorldgenRun.active() || generator.getClass() != NoiseBasedChunkGenerator.class)
            return tickstride$original(bounds, random, x, z, output, stop);
        OptionalInt cached = tickstride$heights.find(x, z, bounds, random, stop);
        if (cached != null) {
            GenerationPath.HEIGHTS.mark();
            if (!NoiseAudit.ENABLED) return cached;
        }
        var value = tickstride$original(bounds, random, x, z, output, stop);
        if (cached != null) BaseHeights.check(x, z, cached, value);
        else tickstride$heights.put(x, z, bounds, random, stop, value);
        return value;
    }
}
