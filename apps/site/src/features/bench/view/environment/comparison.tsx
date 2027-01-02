import { cn } from "cn";
import type { Summary } from "@results/model";
import { Choice } from "@/shared/view/choice";
import { FileContent } from "@/shared/view/file-content";
import { useComparison, useOtherSummary } from "../../viewmodel/use-hardware";
import type { Fields } from "../../model/environment";

type Current = { first: Fields; set: Summary };
function OtherValues({ first, set, other }: Current & { other: Summary }) {
  const vm = useComparison(first, set, other);
  return (
    <>
      {vm.options.length > 1 && (
        <Choice
          label="对比组合"
          value={vm.value}
          options={vm.options}
          onChange={vm.select}
          className="w-full"
        />
      )}
      <FileContent request={vm.request} name="对比环境">
        {() => (
          <FileContent request={vm.detail}>
            {() => (
              <div className="text-sm [overflow-wrap:anywhere]">
                <div className="grid grid-cols-2 gap-2 p-2 text-foreground">
                  <strong>{vm.labels[0]}</strong>
                  <strong>{vm.labels[1]}</strong>
                </div>
                <dl>
                  {vm.values.map(({ key, a, b, different }) => (
                    <div
                      key={key}
                      className={cn(
                        "grid grid-cols-2 gap-x-3 gap-y-1 border-t p-2",
                        different && "bg-accent",
                      )}
                    >
                      <dt className="col-span-full text-xs">{key}</dt>
                      <dd className="font-medium text-foreground">{a}</dd>
                      <dd className="font-medium text-foreground">{b}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </FileContent>
        )}
      </FileContent>
    </>
  );
}
export function Comparison({ id, ...props }: Current & { id: string }) {
  const request = useOtherSummary(id);
  return (
    <FileContent request={request} name="对比记录">
      {(other) => <OtherValues {...props} other={other} />}
    </FileContent>
  );
}
