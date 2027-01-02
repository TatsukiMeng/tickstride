import java.nio.file.Path;
import jdk.jfr.Event;
import jdk.jfr.Name;
import jdk.jfr.Recording;

// 同一份录制覆盖放置报告和分区导出。
class PlacementFixture {
    @Name("tickstride.Decoration")
    static class Decoration extends Event {}

    @Name("tickstride.TerrainQuery")
    static class Query extends Event {
        String kind = "col";
        int x = 10065 * 16;
        int z = 9993 * 16;
        int surfaces;
    }

    @Name("tickstride.Placement")
    static class Placement extends Event {
        String kind;
        String id;
        boolean success;
        int draws;
        int x = 10065;
        int z = 9993;

        Placement(String kind, String id, boolean success, int draws) {
            this.kind = kind;
            this.id = id;
            this.success = success;
            this.draws = draws;
        }
    }

    public static void main(String[] args) throws Exception {
        try (var recording = new Recording()) {
            recording.enable(Placement.class);
            recording.enable(Query.class);
            recording.enable(Decoration.class);
            recording.start();
            recording.dump(Path.of(args[0], "generation.jfr"));
            new Decoration().commit();
            new Query().commit();
            var rejected = new Placement("test:selector", "trees:oak", false, 7);
            rejected.begin();
            new Placement("test:selector", "trees:oak", true, 3).commit();
            new Placement("test:selector", "trees:pine", true, 6).commit();
            new Placement("test:selector", "structure_pack:tree", true, -1).commit();
            var structure = new Placement("structure", "trees:oak", true, 4);
            structure.begin();
            structure.commit();
            rejected.commit();
            recording.stop();
            recording.dump(Path.of(args[1], "generation.jfr"));
        }
    }
}
