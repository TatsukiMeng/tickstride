package io.github.tatsukimeng.tickstride.gametest.worldgen;

// 工作线程只在首次命中时写入，服务端在预热与四批测量的分界清零。
public enum GenerationPath {
    SURFACE,
    CARVERS,
    DIRECT,
    LAYERS,
    DECORATION,
    CELLS,
    COLUMNS,
    EDGES,
    BANDS,
    HEIGHTS,
    LAZY,
    PLACEMENT,
    FLORA,
    VEINS;

    private volatile boolean seen;

    public void mark() {
        if (!seen) seen = true;
    }

    public boolean seen() {
        return seen;
    }

    public String result() {
        return seen ? "hit" : "miss";
    }

    public static void reset() {
        for (var path : values()) path.seen = false;
    }
}
