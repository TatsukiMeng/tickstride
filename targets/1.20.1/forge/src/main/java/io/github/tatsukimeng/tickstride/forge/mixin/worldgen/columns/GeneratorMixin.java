package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnCache;
import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnSampler;
import java.util.OptionalInt;
import java.util.function.Predicate;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Aquifer;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.NoiseSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.blending.Blender;
import org.apache.commons.lang3.mutable.MutableObject;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = NoiseBasedChunkGenerator.class, priority = 950)
abstract class GeneratorMixin {
    @Unique
    private ColumnCache tickstride$cache(LevelHeightAccessor bounds, RandomState random) {
        var generator = (NoiseBasedChunkGenerator) (Object) this;
        if (generator.getClass() != NoiseBasedChunkGenerator.class) return null;
        var cache = ((ColumnCache.Owner) (Object) random).tickstride$queries();
        return cache != null && cache.matches(generator.generatorSettings().value(), bounds) ? cache : null;
    }

    @Redirect(
            method = {"getBaseHeight", "getBaseColumn"},
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/NoiseBasedChunkGenerator;iterateNoiseColumn(Lnet/minecraft/world/level/LevelHeightAccessor;Lnet/minecraft/world/level/levelgen/RandomState;IILorg/apache/commons/lang3/mutable/MutableObject;Ljava/util/function/Predicate;)Ljava/util/OptionalInt;"),
            require = 0)
    private OptionalInt tickstride$query(
            NoiseBasedChunkGenerator generator,
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop) {
        var original = (ColumnInvoker) generator;
        ColumnCache cache = tickstride$cache(bounds, random);
        if (cache == null) return original.tickstride$iterate(bounds, random, x, z, output, stop);
        long pos = ChunkPos.asLong(x, z);
        if (output == null) {
            var cached = cache.height(pos, stop);
            if (cached != null) return cached;
            var height = original.tickstride$iterate(bounds, random, x, z, null, stop);
            cache.rememberHeight(pos, stop, height);
            return height;
        }
        var column = cache.column(pos);
        if (column != null) output.setValue(column);
        else {
            original.tickstride$iterate(bounds, random, x, z, output, null);
            cache.rememberColumn(pos, ((NoiseColumnAccess) (Object) output.getValue()).tickstride$states());
        }
        return OptionalInt.empty();
    }

    @Redirect(
            method = "iterateNoiseColumn",
            at = @At(value = "NEW", target = "net/minecraft/world/level/levelgen/NoiseChunk"),
            require = 0)
    private NoiseChunk tickstride$column(
            int cells,
            RandomState random,
            int startX,
            int startZ,
            NoiseSettings shape,
            DensityFunctions.BeardifierOrMarker beard,
            NoiseGeneratorSettings settings,
            Aquifer.FluidPicker picker,
            Blender blender,
            LevelHeightAccessor bounds,
            RandomState state,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop) {
        var cache = tickstride$cache(bounds, random);
        var noise = cache != null && output != null ? cache.take(startX, startZ) : null;
        if (noise == null)
            noise = new NoiseChunk(cells, random, startX, startZ, shape, beard, settings, picker, blender);
        if (cache != null) ((ColumnSampler.Context) noise).tickstride$prepare(cache, x, z, output == null);
        return noise;
    }

    @Redirect(
            method = "iterateNoiseColumn",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/levelgen/NoiseChunk;stopInterpolation()V"),
            require = 0)
    private void tickstride$end(NoiseChunk noise) {
        noise.stopInterpolation();
        ((ColumnSampler.Context) noise).tickstride$release();
    }

    @Redirect(
            method = "iterateNoiseColumn",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/levelgen/NoiseChunk;selectCellYZ(II)V"))
    private void tickstride$select(NoiseChunk noise, int y, int z) {
        ((ColumnSampler.Context) noise).tickstride$select(y, z);
    }
}
