package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import java.util.OptionalInt;
import java.util.function.Predicate;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;
import org.apache.commons.lang3.mutable.MutableObject;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(NoiseBasedChunkGenerator.class)
public interface ColumnInvoker {
    @Invoker("iterateNoiseColumn")
    OptionalInt tickstride$iterate(
            LevelHeightAccessor bounds,
            RandomState random,
            int x,
            int z,
            MutableObject<NoiseColumn> output,
            Predicate<BlockState> stop);
}
