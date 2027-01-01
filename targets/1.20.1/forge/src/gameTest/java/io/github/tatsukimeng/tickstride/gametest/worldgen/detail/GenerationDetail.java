package io.github.tatsukimeng.tickstride.gametest.worldgen.detail;

import jdk.jfr.Event;
import jdk.jfr.Name;
import jdk.jfr.StackTrace;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;

public final class GenerationDetail {
    private GenerationDetail() {}

    @Name("tickstride.Decoration")
    @StackTrace(false)
    public static final class Decoration extends Event {
        public int x;
        public int z;
    }

    @Name("tickstride.Placement")
    @StackTrace(false)
    public static final class Placement extends Event {
        public String id;
        public String kind;
        public int x;
        public int z;
        public int draws;
        public boolean success;

        public Placement(String id, String kind, int x, int z, RandomSource random) {
            this.id = id;
            this.kind = kind;
            this.x = x;
            this.z = z;
            draws = random instanceof WorldgenRandom rng ? rng.getCount() : -1;
            begin();
        }

        public void finish(RandomSource random, boolean success) {
            end();
            this.success = success;
            if (random instanceof WorldgenRandom rng) draws = rng.getCount() - draws;
            commit();
        }
    }

    @Name("tickstride.Fill")
    @StackTrace(false)
    public static final class Fill extends Event {
        public long slicesNs;
        public long cellsNs;
        public int cells;
    }
}
