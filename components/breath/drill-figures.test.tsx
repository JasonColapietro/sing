import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BreathDrillFigure } from "./drill-figures";

it("paints the sustain figure's flat line: its gradient is not sized by the line's empty box", () => {
  const html = renderToStaticMarkup(<BreathDrillFigure drill="sustain" />);
  expect(html).toMatch(/<linearGradient id="breath-sustain-fade" gradientUnits="userSpaceOnUse"/);
});
