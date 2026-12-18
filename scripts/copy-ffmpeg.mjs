// Copies the ffmpeg.wasm files into /public so the browser loads them from our own site.
import { cpSync, mkdirSync, existsSync } from "node:fs";
const out = "public/ffmpeg";
if (!existsSync("node_modules/@ffmpeg/ffmpeg")) process.exit(0);
mkdirSync(`${out}/core`, { recursive: true });
cpSync("node_modules/@ffmpeg/ffmpeg/dist/esm", `${out}/esm`, { recursive: true });
cpSync("node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js", `${out}/core/ffmpeg-core.js`);
cpSync("node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm", `${out}/core/ffmpeg-core.wasm`);
console.log("ffmpeg files copied to public/ffmpeg");
