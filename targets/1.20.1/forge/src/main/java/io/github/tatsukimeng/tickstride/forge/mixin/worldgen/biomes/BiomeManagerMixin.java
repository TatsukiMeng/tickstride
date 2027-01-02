package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.biomes;

import net.minecraft.world.level.biome.BiomeManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = BiomeManager.class, priority = 950)
abstract class BiomeManagerMixin {
    @Redirect(
            method = "getFiddledDistance",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/biome/BiomeManager;getFiddle(J)D"),
            require = 0)
    private static double tickstride$offset(long state) {
        // 取第 24 至 33 位等价于有符号右移后对 1024 做 floorMod。
        return (((int) (state >>> 24) & 1023) - 512) * (0.9 / 1024.0);
    }
}
