package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.biomes;

import io.github.tatsukimeng.tickstride.worldgen.biomes.ClimateSamples;
import net.minecraft.world.level.biome.Climate;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Climate.Sampler.class)
abstract class SamplerMixin {
    @Inject(method = "<init>", at = @At("RETURN"))
    private void tickstride$climate(CallbackInfo ci) {
        var sampler = (Climate.Sampler) (Object) this;
        ClimateSamples.enable(sampler.temperature());
        ClimateSamples.enable(sampler.humidity());
        ClimateSamples.enable(sampler.continentalness());
        ClimateSamples.enable(sampler.erosion());
        ClimateSamples.enable(sampler.weirdness());
    }
}
