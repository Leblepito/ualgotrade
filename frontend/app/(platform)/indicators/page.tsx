import IndicatorsClient from "./IndicatorsClient";
import { FundingRateBanner } from "@/components/FundingRateBanner";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Indicators Workbench",
  description: "U2Algo indicators workbench on live crypto OHLCV (computed in backend).",
  path: "/indicators",
});

export default function IndicatorsPage() {
  return (
    <IndicatorsClient>
      <FundingRateBanner />
    </IndicatorsClient>
  );
}
