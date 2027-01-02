package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.SectionPos;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplateManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ChunkGenerator.class)
abstract class StructureAttemptMixin {
    @Inject(method = "createStructures", at = @At("HEAD"))
    private void tickstride$scan(
            RegistryAccess access,
            ChunkGeneratorStructureState state,
            StructureManager manager,
            ChunkAccess chunk,
            StructureTemplateManager templates,
            CallbackInfo ci) {
        StructureTrace.start("scan", "-", chunk.getPos());
    }

    @Inject(method = "createStructures", at = @At("RETURN"))
    private void tickstride$scanned(CallbackInfo ci) {
        StructureTrace.finish(false, 0);
    }

    @Inject(method = "tryGenerateStructure", at = @At("HEAD"))
    private void tickstride$attempt(
            StructureSet.StructureSelectionEntry entry,
            StructureManager manager,
            RegistryAccess access,
            RandomState random,
            StructureTemplateManager templates,
            long seed,
            ChunkAccess chunk,
            ChunkPos pos,
            SectionPos section,
            CallbackInfoReturnable<Boolean> result) {
        String id = entry.structure()
                .unwrapKey()
                .map(key -> key.location().toString())
                .orElse("unregistered");
        StructureTrace.start("attempt", id, pos);
    }

    @Inject(method = "tryGenerateStructure", at = @At("RETURN"))
    private void tickstride$result(
            StructureSet.StructureSelectionEntry entry,
            StructureManager manager,
            RegistryAccess access,
            RandomState random,
            StructureTemplateManager templates,
            long seed,
            ChunkAccess chunk,
            ChunkPos pos,
            SectionPos section,
            CallbackInfoReturnable<Boolean> result) {
        boolean valid = result.getReturnValueZ();
        StructureTrace.finish(
                valid,
                valid
                        ? chunk.getStartForStructure(entry.structure().value())
                                .getPieces()
                                .size()
                        : 0);
    }
}
