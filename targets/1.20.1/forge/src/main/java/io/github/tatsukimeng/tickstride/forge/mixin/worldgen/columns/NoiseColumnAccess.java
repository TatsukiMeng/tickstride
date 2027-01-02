package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(NoiseColumn.class)
public interface NoiseColumnAccess {
    @Accessor("column")
    BlockState[] tickstride$states();
}
