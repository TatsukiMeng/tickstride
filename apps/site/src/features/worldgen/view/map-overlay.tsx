import { mapOverlay } from "../viewmodel/terrain";
export function MapOverlay({ id, metric }: { id: string; metric: string }) {
  const { columns, block, dense, repeat, pins } = mapOverlay(id, metric);
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full"
      viewBox="0 0 706 714"
      aria-hidden
    >
      <defs>
        <pattern id="cells" width="25" height="25" patternUnits="userSpaceOnUse" x="153" y="157">
          <path d="M0 25V0H25" stroke="#1f435c" strokeOpacity=".5" fill="none" strokeWidth="2" />
        </pattern>
        <pattern id="dots" width="25" height="25" patternUnits="userSpaceOnUse" x="153" y="157">
          <rect
            x="9"
            y="9"
            width="7"
            height="7"
            fill="#fdf5dc"
            stroke="#174673"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>
      {block ? (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const active = metric === "across" ? i !== 4 : i === 4;
            return (
              <g
                key={i}
                transform={`translate(${53 + (i % 3) * 200},${57 + Math.floor(i / 3) * 200})`}
              >
                <rect
                  width="200"
                  height="200"
                  stroke="#ccdeee"
                  strokeWidth="2"
                  fill={active ? "#1574aa88" : "url(#cells)"}
                />
                {active &&
                  Array.from({ length: 8 }, (_, j) => (
                    <rect
                      key={j}
                      x={95}
                      y={18 + j * 21}
                      width="18"
                      height="18"
                      fill={metric === "write" && j % 2 ? "#75d4e6" : "#fff6dc"}
                    />
                  ))}
              </g>
            );
          })}
        </g>
      ) : (
        <>
          {columns && (
            <>
              <rect
                x="153"
                y="157"
                width="400"
                height="400"
                stroke="#235784"
                strokeWidth="3"
                fill="url(#cells)"
              />
              <rect
                x="226"
                y="216"
                width="170"
                height="110"
                stroke="#fff9ee"
                strokeWidth="5"
                fill="none"
              />
            </>
          )}
          {(dense || metric === "range") && (
            <rect
              x="153"
              y="157"
              width="400"
              height="400"
              fill="url(#dots)"
              stroke="#133e68"
              strokeWidth="3"
            />
          )}
          {pins.map(([x, y], i) => (
            <g key={i}>
              <rect
                x={x - 6}
                y={y - 6}
                width="13"
                height="13"
                fill="#fff6d0"
                stroke="#13568f"
                strokeWidth="3"
              />
              {repeat && (
                <rect
                  x={x - 14}
                  y={y - 14}
                  width="29"
                  height="29"
                  stroke="#173e58"
                  strokeWidth="3"
                  fill="none"
                />
              )}
            </g>
          ))}
          {metric === "range" && (
            <path
              d="M108 357H598M353 112V602"
              stroke="#f6f9fd"
              strokeWidth="3"
              strokeDasharray="8 5"
            />
          )}
        </>
      )}
    </svg>
  );
}
