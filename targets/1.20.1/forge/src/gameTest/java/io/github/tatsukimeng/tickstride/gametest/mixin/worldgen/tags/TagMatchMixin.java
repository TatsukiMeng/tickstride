package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.tags;

import io.github.tatsukimeng.tickstride.gametest.worldgen.features.TagAudit;
import java.util.Set;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.structure.templatesystem.TagMatchTest;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(TagMatchTest.class)
abstract class TagMatchMixin {
    // bindTags 整体替换不可变集合。两槽各自只保存一种结果，并发换掉任一槽只影响命中率。
    @Unique
    private Set<?> tickstride$member;

    @Unique
    private Set<?> tickstride$absent;

    @Redirect(
            method = "test",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/block/state/BlockState;is(Lnet/minecraft/tags/TagKey;)Z"))
    private boolean tickstride$test(BlockState state, TagKey<Block> tag) {
        Set<?> tags = ((HolderTagsAccessor) state.getBlockHolder()).tickstride$tags();
        boolean member;
        if (tags == tickstride$member) member = true;
        else if (tags == tickstride$absent) member = false;
        else {
            member = tags.contains(tag);
            if (member) tickstride$member = tags;
            else tickstride$absent = tags;
            if (TagAudit.ENABLED) TagAudit.miss();
        }
        if (TagAudit.ENABLED) TagAudit.check(state, tag, member);
        return member;
    }
}
