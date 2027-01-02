package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.blocks;

import net.minecraft.world.level.chunk.HashMapPalette;
import net.minecraft.world.level.chunk.LinearPalette;
import net.minecraft.world.level.chunk.Palette;
import net.minecraft.world.level.chunk.PalettedContainer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = PalettedContainer.class, priority = 950)
abstract class PaletteMixin {
    // 方块与群系共用的调用点能遇到四种调色板。分开常用实现，让 JIT 内联各自的 valueFor。
    @Redirect(
            method = "get(I)Ljava/lang/Object;",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Lnet/minecraft/world/level/chunk/Palette;valueFor(I)Ljava/lang/Object;"),
            require = 0)
    private Object tickstride$read(Palette<?> palette, int id) {
        if (palette instanceof LinearPalette<?> linear) return linear.valueFor(id);
        if (palette instanceof HashMapPalette<?> hash) return hash.valueFor(id);
        return palette.valueFor(id);
    }
}
