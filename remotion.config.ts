import { Config } from "@remotion/cli/config";
// Headless GitHub Actions has no GPU: swangle (SwiftShader ANGLE) renders WebGL in software.
Config.setChromiumOpenGlRenderer("swangle");
Config.setVideoImageFormat("jpeg");
// assets/ is the public folder (Montserrat font for captions)
Config.setPublicDir("./assets");
