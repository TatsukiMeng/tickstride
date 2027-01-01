package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.gradient;

import net.minecraft.world.level.levelgen.synth.SimplexNoise;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(SimplexNoise.class)
public interface SimplexAccess {
    @Accessor("GRADIENT")
    static int[][] tickstride$gradients() {
        throw new AssertionError();
    }
}
