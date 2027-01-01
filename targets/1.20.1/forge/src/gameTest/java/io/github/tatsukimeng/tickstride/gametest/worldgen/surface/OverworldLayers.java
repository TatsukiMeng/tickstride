package io.github.tatsukimeng.tickstride.gametest.worldgen.surface;

import net.minecraft.data.worldgen.SurfaceRuleData;
import net.minecraft.util.KeyDispatchDataCodec;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.SurfaceRules;

public final class OverworldLayers extends SurfaceRules implements SurfaceRules.RuleSource {
    private static final RuleSource OVERWORLD = SurfaceRuleData.overworld();
    // Condition 在游戏包内可见。用恒定返回值把原版的列条件绑定成一次非空判断。
    private static final RuleSource ABOVE = ifTrue(abovePreliminarySurface(), state(Blocks.STONE.defaultBlockState()));
    private final RuleSource original;
    private final int aboveBedrock;

    private OverworldLayers(RuleSource original, int minY) {
        this.original = original;
        aboveBedrock = minY + 5;
    }

    public static RuleSource select(RuleSource source, int minY) {
        return OVERWORLD.equals(source) ? new OverworldLayers(source, minY) : source;
    }

    @Override
    public SurfaceRule apply(Context context) {
        SurfaceRule rules = original.apply(context);
        SurfaceRule nearSurface = ABOVE.apply(context);
        var deepslate = Blocks.DEEPSLATE.defaultBlockState();
        return (x, y, z) -> {
            // 基岩和深板岩渐变区保留原随机判定。
            if (y < aboveBedrock || (y > 0 && y < 8) || nearSurface.tryApply(x, y, z) != null) {
                return rules.tryApply(x, y, z);
            }
            return y <= 0 ? deepslate : null;
        };
    }

    @Override
    public KeyDispatchDataCodec<? extends RuleSource> codec() {
        return original.codec();
    }
}
