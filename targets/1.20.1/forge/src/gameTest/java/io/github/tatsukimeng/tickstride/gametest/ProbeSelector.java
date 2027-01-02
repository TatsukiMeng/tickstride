package io.github.tatsukimeng.tickstride.gametest;

import java.util.List;
import java.util.Set;
import org.objectweb.asm.tree.ClassNode;
import org.spongepowered.asm.mixin.extensibility.IMixinConfigPlugin;
import org.spongepowered.asm.mixin.extensibility.IMixinInfo;

// 计时组不变换逐特征、逐单元调用点，保留上游原有的内联和重定向。
public final class ProbeSelector implements IMixinConfigPlugin {
    @Override
    public boolean shouldApplyMixin(String target, String mixin) {
        if (Boolean.getBoolean("tickstride.cellSession") && mixin.contains(".worldgen."))
            return mixin.endsWith(".cells.Corners") || mixin.contains(".worldgen.capture.");
        if (mixin.contains(".worldgen.capture.")) return false;
        if (mixin.contains(".worldgen.tags.")) return Boolean.getBoolean("tickstride.tags");
        if (mixin.contains(".worldgen.lazy.")) return Boolean.getBoolean("tickstride.lazy");
        if (mixin.contains(".worldgen.edges.")) return Boolean.getBoolean("tickstride.edges");
        if (mixin.contains(".worldgen.veins."))
            return Boolean.getBoolean("tickstride.veins")
                    && mixin.endsWith(".OreAuditMixin") == Boolean.getBoolean("tickstride.audit");
        if (mixin.contains(".worldgen.cells.")) return Boolean.getBoolean("tickstride.cells");
        if (mixin.contains(".worldgen.placement.")) return Boolean.getBoolean("tickstride.placement");
        if (mixin.contains(".worldgen.gradient.")) return Boolean.getBoolean("tickstride.gradient");
        if (mixin.contains(".worldgen.sky.")) return Boolean.getBoolean("tickstride.sky");
        if (mixin.contains(".worldgen.reach.")) return Boolean.getBoolean("tickstride.reach");
        if (mixin.contains(".worldgen.decoration.")) return System.getProperty("tickstride.decoration") != null;
        if (mixin.contains(".worldgen.columns.")) return Boolean.getBoolean("tickstride.columns");
        if (mixin.contains(".worldgen.heights.")) return Boolean.getBoolean("tickstride.heights");
        if (mixin.contains(".worldgen.flora.")) return Boolean.getBoolean("tickstride.flora");
        if (mixin.contains(".worldgen.terrain.")) return Boolean.getBoolean("tickstride.traceQueries");
        if (mixin.contains(".worldgen.structures.")) return Boolean.getBoolean("tickstride.structures");
        if (mixin.contains(".worldgen.detail.")) return Boolean.getBoolean("tickstride.detail");
        if (mixin.endsWith(".AquiferAirMixin")) return System.getProperty("tickstride.aquifer") != null;
        if (mixin.endsWith(".SurfaceRulesMixin")) return "layers".equals(System.getProperty("tickstride.scheduler"));
        return true;
    }

    @Override
    public void onLoad(String name) {}

    @Override
    public String getRefMapperConfig() {
        return null;
    }

    @Override
    public void acceptTargets(Set<String> own, Set<String> others) {}

    @Override
    public List<String> getMixins() {
        return null;
    }

    @Override
    public void preApply(String target, ClassNode node, String name, IMixinInfo info) {}

    @Override
    public void postApply(String target, ClassNode node, String name, IMixinInfo info) {}
}
