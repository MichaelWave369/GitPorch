// Fixed, opt-in audit budget for the reviewed ANC HARBOR source only.
export const ANC_HISTORY_PIN='857d2000248b801a154a7ade44af4de70b38f173';
export const ANC_HISTORY_TREE='e14b0baaee979c3f48c3a560666720aeb140956a';
export const ANC_HISTORY_PROFILE=Object.freeze({commits:192,filesPerCommit:512,
  uniqueBlobs:512,blobBytes:8*1024*1024,totalBlobBytes:64*1024*1024});
export function requireAncProfile(baseline){
  if(baseline?.source?.head!==ANC_HISTORY_PIN||
     baseline?.source?.commitCount!==141||
     baseline?.commits?.length!==141||
     baseline?.commits?.at(-1)?.gitSha!==ANC_HISTORY_PIN)
    throw Error('ANC expanded profile requires exact pinned 141-commit baseline');
}
