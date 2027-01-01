package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import io.github.tatsukimeng.tickstride.gametest.worldgen.surface.OverworldLayers;
import net.minecraft.core.Registry;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeManager;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.SurfaceRules.RuleSource;
import net.minecraft.world.level.levelgen.SurfaceSystem;
import net.minecraft.world.level.levelgen.WorldGenerationContext;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Mixin(SurfaceSystem.class)
abstract class SurfaceRulesMixin {
    @ModifyVariable(method = "buildSurface", at = @At("HEAD"), argsOnly = true)
    private RuleSource tickstride$layers(
            RuleSource source,
            RandomState state,
            BiomeManager manager,
            Registry<Biome> biomes,
            boolean legacy,
            WorldGenerationContext heights,
            ChunkAccess chunk,
            NoiseChunk noise,
            RuleSource original) {
        if (!WorldgenRun.layers()) return source;
        var selected = OverworldLayers.select(source, heights.getMinGenY());
        if (selected != source) GenerationPath.LAYERS.mark();
        return selected;
    }
}
