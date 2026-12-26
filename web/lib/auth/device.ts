/** What the device calls itself, for wording only. Nothing about security depends on it. */
export function deviceFrom(agent: string | null): string {
  return (["iPhone", "iPad", "Android", "Mac", "Windows"] as const).find((d) => agent?.includes(d)) ?? "This device";
}
/** "Face ID" on an iPhone. Other devices may use a fingerprint or PIN, so they get the general name. */
export const unlockName = (agent: string | null) => (deviceFrom(agent) === "iPhone" ? "Face ID" : "a passkey");
