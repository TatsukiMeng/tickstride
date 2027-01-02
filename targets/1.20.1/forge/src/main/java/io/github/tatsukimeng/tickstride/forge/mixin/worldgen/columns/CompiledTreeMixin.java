package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnSampler;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;

@Pseudo
@Mixin(targets = "com.ishland.c2me.opts.worldgen.dfc.IDfcTree", remap = false)
interface CompiledTreeMixin extends ColumnSampler.Compiled {}
