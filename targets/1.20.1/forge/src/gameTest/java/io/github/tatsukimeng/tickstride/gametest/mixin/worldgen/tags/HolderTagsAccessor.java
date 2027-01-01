package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.tags;

import java.util.Set;
import net.minecraft.core.Holder;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(Holder.Reference.class)
public interface HolderTagsAccessor {
    @Accessor("tags")
    Set<?> tickstride$tags();
}
