package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.flora;

import net.minecraft.util.valueproviders.IntProvider;
import net.minecraft.world.level.levelgen.placement.RandomOffsetPlacement;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(RandomOffsetPlacement.class)
public interface OffsetAccess {
    @Accessor("xzSpread")
    IntProvider tickstride$horizontal();

    @Accessor("ySpread")
    IntProvider tickstride$vertical();
}
