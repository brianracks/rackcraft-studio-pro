import { ChoiceStepper, FieldLabel } from "@/components/ui/input";
import {
  FENCE_HEIGHT_OPTIONS,
  fenceLayout,
  normalizeFenceHeight,
} from "@/lib/rack/chain-link";
import { formatPlanLength } from "@/lib/rack/plan-draw";
import { useRackStore } from "@/lib/rack/store";

/** Height + post summary for the selected chain-link fence (config specs). */
export function ChainLinkFields({ fenceId }: { fenceId: string }) {
  const fence = useRackStore((s) =>
    (s.facility.chainLinkFences ?? []).find((entry) => entry.id === fenceId),
  );
  const patchChainLinkFence = useRackStore((s) => s.patchChainLinkFence);
  if (!fence) return null;
  const layout = fenceLayout(fence.points);
  return (
    <div className="grid w-full gap-2">
      <div className="min-w-0">
        <FieldLabel>Fence height</FieldLabel>
        <ChoiceStepper
          label="chain-link fence height"
          value={normalizeFenceHeight(fence.heightFt)}
          options={FENCE_HEIGHT_OPTIONS.map((ft) => ({ value: ft, label: `${ft}' H` }))}
          onValue={(heightFt) => patchChainLinkFence(fenceId, { heightFt })}
        />
      </div>
      <p className="text-xs text-muted">
        {formatPlanLength(layout.lengthFt)} run · {layout.terminalPosts} terminal +{" "}
        {layout.linePosts} line posts (max 10' on center) · {layout.topRailPieces}× 21' top rail
      </p>
    </div>
  );
}
