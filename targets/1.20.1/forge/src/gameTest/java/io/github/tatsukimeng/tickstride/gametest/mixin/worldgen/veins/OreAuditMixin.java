package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.veins;

import io.github.tatsukimeng.tickstride.gametest.worldgen.features.OreTrace;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.OreVeins;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.feature.OreFeature;
import net.minecraft.world.level.levelgen.feature.configurations.OreConfiguration;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(OreFeature.class)
abstract class OreAuditMixin {
    @Unique
    private static final ThreadLocal<OreTrace> tickstride$trace = new ThreadLocal<>();

    @Inject(method = "doPlace", at = @At("HEAD"))
    private void tickstride$begin(
            WorldGenLevel world,
            RandomSource random,
            OreConfiguration ore,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height,
            CallbackInfoReturnable<Boolean> ci) {
        if (OreVeins.supports(ore)) tickstride$trace.set(new OreTrace(ore, random));
    }

    @Redirect(method = "doPlace", at = @At(value = "INVOKE", target = "Lnet/minecraft/util/RandomSource;nextDouble()D"))
    private double tickstride$random(RandomSource source) {
        double sample = source.nextDouble();
        OreTrace trace = tickstride$trace.get();
        if (trace != null) trace.sample(sample);
        return sample;
    }

    @Redirect(
            method = "doPlace",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/WorldGenLevel;ensureCanWrite(Lnet/minecraft/core/BlockPos;)Z"))
    private boolean tickstride$position(WorldGenLevel world, BlockPos pos) {
        OreTrace trace = tickstride$trace.get();
        if (trace != null) trace.visit(pos);
        return world.ensureCanWrite(pos);
    }

    @Redirect(
            method = "doPlace",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/chunk/LevelChunkSection;getBlockState(III)Lnet/minecraft/world/level/block/state/BlockState;"))
    private BlockState tickstride$read(LevelChunkSection section, int x, int y, int z) {
        BlockState state = section.getBlockState(x, y, z);
        OreTrace trace = tickstride$trace.get();
        if (trace != null) trace.predict(state);
        return state;
    }

    @Redirect(
            method = "doPlace",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/chunk/LevelChunkSection;setBlockState(IIILnet/minecraft/world/level/block/state/BlockState;Z)Lnet/minecraft/world/level/block/state/BlockState;"))
    private BlockState tickstride$write(
            LevelChunkSection section, int x, int y, int z, BlockState state, boolean lock) {
        OreTrace trace = tickstride$trace.get();
        if (trace != null) trace.write(state);
        return section.setBlockState(x, y, z, state, lock);
    }

    @Inject(method = "doPlace", at = @At("RETURN"))
    private void tickstride$end(
            WorldGenLevel world,
            RandomSource random,
            OreConfiguration ore,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height,
            CallbackInfoReturnable<Boolean> ci) {
        OreTrace trace = tickstride$trace.get();
        if (trace == null) return;
        tickstride$trace.remove();
        trace.verify(world, ci.getReturnValueZ(), x0, x1, z0, z1, y0, y1, minX, minY, minZ, width, height);
    }
}
