import fs from "node:fs";

const path = new URL("../verified-baseline.json", import.meta.url);
const value = JSON.parse(fs.readFileSync(path, "utf8"));
const sha = /^[0-9a-f]{40}$/;
const digest = /^sha256:[0-9a-f]{64}$/;

if (!sha.test(value.commit)) throw new Error("verified baseline commit must be a full SHA");
if (value.workflow !== "Dev Verify and Package") throw new Error("unexpected verified workflow");
if (!Number.isInteger(value.runNumber) || value.runNumber < 1) throw new Error("invalid run number");
if (!digest.test(value.installArtifactDigest)) throw new Error("invalid install artifact digest");
if (!digest.test(value.visualArtifactDigest)) throw new Error("invalid visual artifact digest");
if (value.status !== "verified") throw new Error("baseline status must be verified");

console.log(`Verified baseline ${value.commit.slice(0, 12)} / Run ${value.runNumber}`);
