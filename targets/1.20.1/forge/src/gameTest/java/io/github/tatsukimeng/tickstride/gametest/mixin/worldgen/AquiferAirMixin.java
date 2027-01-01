package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Aquifer;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.NoiseSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.blending.Blender;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(NoiseChunk.class)
abstract class AquiferAirMixin implements SkyLimit.Water {
    @Override
    public int tickstride$airY() {
        return tickstride$airY;
    }

    @Unique
    private int tickstride$airY = Integer.MAX_VALUE;

    @Unique
    private int tickstride$checked;

    @Inject(method = "<init>", at = @At("RETURN"))
    private void tickstride$bound(
            int cells,
            RandomState state,
            int x,
            int z,
            NoiseSettings noise,
            DensityFunctions.BeardifierOrMarker beard,
            NoiseGeneratorSettings settings,
            Aquifer.FluidPicker picker,
            Blender blender,
            CallbackInfo ci) {
        if (!WorldgenRun.air()
                || cells * noise.getCellWidth() != 16
                || !settings.isAquifersEnabled()
                || settings.defaultFluid() != Blocks.WATER.defaultBlockState()) return;
        NoiseChunk chunk = (NoiseChunk) (Object) this;
        // 每个候选中心的 13 点采样至少有一点落在这九个对齐位置。
        int max = Math.max(-54, settings.seaLevel());
        for (int dx = 0; dx <= 8; dx += 4)
            for (int dz = 0; dz <= 8; dz += 4) max = Math.max(max, chunk.preliminarySurfaceLevel(x + dx, z + dz));
        // 高出五格后压力项小于 -2，原版不再采样屏障噪声。
        if (max != Integer.MAX_VALUE) tickstride$airY = max + 5;
    }

    @SuppressWarnings("target") // javac 的元素列表不含合成的材料 lambda，重映射使用完整描述符。
    @Redirect(
            method =
                    "lambda$new$0(Lnet/minecraft/world/level/levelgen/DensityFunction;Lnet/minecraft/world/level/levelgen/DensityFunction$FunctionContext;)Lnet/minecraft/world/level/block/state/BlockState;",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/Aquifer;computeSubstance(Lnet/minecraft/world/level/levelgen/DensityFunction$FunctionContext;D)Lnet/minecraft/world/level/block/state/BlockState;"))
    private BlockState tickstride$material(Aquifer aquifer, DensityFunction.FunctionContext pos, double density) {
        if (WorldgenRun.AIR && pos.blockY() >= tickstride$airY && density <= 0) {
            if (WorldgenRun.CHECK_AIR) {
                BlockState actual = aquifer.computeSubstance(pos, density);
                if (actual != Blocks.AIR.defaultBlockState())
                    throw new IllegalStateException(
                            "含水层预期空气，得到 " + actual + " @ " + pos.blockX() + "," + pos.blockY() + "," + pos.blockZ());
                tickstride$checked++;
            }
            return Blocks.AIR.defaultBlockState();
        }
        return aquifer.computeSubstance(pos, density);
    }

    @Inject(method = "stopInterpolation", at = @At("RETURN"))
    private void tickstride$record(CallbackInfo ci) {
        if (WorldgenRun.CHECK_AIR && tickstride$checked > 0) WorldgenRun.checkedAir(tickstride$checked);
    }
}
