import { Config } from "@remotion/cli/config";

// Cuerex render defaults. Output dimensions/fps come from the
// <Composition> in src/Root.tsx (derived from project-config.json),
// so we only configure encoding here.
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setCodec("h264");
