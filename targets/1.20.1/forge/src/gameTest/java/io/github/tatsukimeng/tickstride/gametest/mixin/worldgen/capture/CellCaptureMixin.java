package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.capture;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.CellSession;
import java.util.List;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(NoiseChunk.class)
abstract class CellCaptureMixin {
    @Accessor("interpolators")
    abstract List<NoiseChunk.NoiseInterpolator> tickstride$samplers();

    @Inject(method = "selectCellYZ", at = @At("RETURN"))
    private void tickstride$capture(int y, int z, CallbackInfo ci) {
        CellSession.capture(tickstride$samplers());
    }
}
