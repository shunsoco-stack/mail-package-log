import { constants } from "node:fs";
import { copyFile, lstat, readdir, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

function insideOutput(output, directory, name) {
  const absolute = resolve(directory, name);
  const pathFromOutput = relative(output, absolute);

  if (
    !pathFromOutput ||
    isAbsolute(pathFromOutput) ||
    pathFromOutput === ".." ||
    pathFromOutput.startsWith(".." + sep)
  ) {
    throw new Error("Static export path is outside the build output.");
  }

  return absolute;
}

async function writeFlatSegment(source, destination) {
  try {
    await copyFile(source, destination, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}

async function repairSegmentTree(output, route, directory, segments) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const source = insideOutput(output, directory, entry.name);

    if (entry.isDirectory() && !entry.isSymbolicLink()) {
      await repairSegmentTree(output, route, source, [...segments, entry.name]);
    } else if (entry.isFile() && entry.name.endsWith(".txt")) {
      const expectedName = [...segments, entry.name].join(".");
      await writeFlatSegment(source, insideOutput(output, route, expectedName));
    }
  }
}

async function visitRoutes(output, route) {
  for (const entry of await readdir(route, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name === "_next") continue;

    const directory = insideOutput(output, route, entry.name);

    if (entry.name.startsWith("__next.")) {
      await repairSegmentTree(output, route, directory, [entry.name]);
    } else {
      await visitRoutes(output, directory);
    }
  }
}

if (process.platform === "win32") {
  const output = join(await realpath(process.cwd()), "out");
  const outputInfo = await lstat(output);

  if (!outputInfo.isDirectory() || outputInfo.isSymbolicLink()) {
    throw new Error("Expected the local Next.js export directory.");
  }

  // Windows exports can retain backslashes where the client requests dot-separated RSC paths.
  await visitRoutes(output, output);
}
