import React from "react";
import { Composition } from "remotion";
import { BaksoRaksasa, FPS, TOTAL_FRAMES } from "./Bakso";

export const Root: React.FC = () => (
  <Composition id="BaksoRaksasa" component={BaksoRaksasa} durationInFrames={TOTAL_FRAMES}
    fps={FPS} width={1080} height={1920} />
);
