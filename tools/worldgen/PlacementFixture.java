import java.nio.file.Path;
import jdk.jfr.Event;
import jdk.jfr.Name;
import jdk.jfr.Recording;

// 给 CLI 测试提供装饰报告读取的四个字段。
class PlacementFixture {
    @Name("tickstride.Placement")
    static class Placement extends Event {
        String kind;
        String id;
        boolean success;
        int draws;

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
            recording.start();
            recording.dump(Path.of(args[0], "generation.jfr"));
            var rejected = new Placement("test:selector", "trees:oak", false, 7);
            rejected.begin();
            new Placement("test:selector", "trees:oak", true, 3).commit();
            new Placement("test:selector", "trees:pine", true, 6).commit();
            new Placement("test:selector", "structure_pack:tree", true, -1).commit();
            new Placement("structure", "trees:oak", true, 4).commit();
            rejected.commit();
            recording.stop();
            recording.dump(Path.of(args[1], "generation.jfr"));
        }
    }
}
