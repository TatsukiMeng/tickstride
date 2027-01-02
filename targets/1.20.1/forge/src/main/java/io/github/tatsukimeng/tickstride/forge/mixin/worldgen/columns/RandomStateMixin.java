package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnCache;
import net.minecraft.core.HolderGetter;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.synth.NormalNoise;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(RandomState.class)
abstract class RandomStateMixin implements ColumnCache.Owner {
    @Unique
    private ColumnCache tickstride$cache;

    @Inject(method = "<init>", at = @At("RETURN"))
    private void tickstride$create(
            NoiseGeneratorSettings settings,
            HolderGetter<NormalNoise.NoiseParameters> noises,
            long seed,
            CallbackInfo ci) {
        tickstride$cache = ColumnCache.create((RandomState) (Object) this, settings);
    }

    @Override
    public ColumnCache tickstride$queries() {
        return tickstride$cache;
    }
}
