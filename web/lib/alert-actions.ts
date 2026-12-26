"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { addDevice, checkPrices, readAlerts, removeDevice, send } from "./alerts";
import { deviceFrom } from "./auth/device";
import { COOKIE, tokenIsValid } from "./auth/session";
import { Device, isPushService } from "./engine/alerts";

type Result = { error?: string; done?: string };
async function guard() {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
}

const New = Device.pick({ endpoint: true, keys: true }).refine((d) => isPushService(d.endpoint));
export async function turnOnAlerts(input: unknown): Promise<Result> {
  await guard();
  const parsed = New.safeParse(input);
  if (!parsed.success) return { error: "This browser's notification service isn't supported. Try Safari on your iPhone, or Chrome." };
  const device: Device = { ...parsed.data, name: deviceFrom((await headers()).get("user-agent")), added: new Date().toISOString().slice(0, 10) };
  try {
    await addDevice(device);
    const { reached } = await send({ ...(await readAlerts()), devices: [device] }, { title: "Alerts are on", body: "You'll hear from White Lotus when a price is reached or almost reached.", href: "/alerts" }, "hello");
    if (!reached) { await removeDevice(device.endpoint); return { error: "The test notification didn't go through, so alerts are still off. Try again in a moment." }; }
  } catch (error) {
    console.error("Turning on alerts failed:", error instanceof Error ? error.name : "unknown");
    return { error: "That didn't save. Try again in a moment." };
  }
  after(() => checkPrices().then(() => {}, (error) => console.error("The first check failed:", error instanceof Error ? error.message : "unknown")));
  revalidatePath("/alerts");
  return { done: "Alerts are on. A test notification is on its way." };
}

export async function turnOffAlerts(endpoint: unknown): Promise<Result> {
  await guard();
  const parsed = z.string().max(1000).safeParse(endpoint);
  if (!parsed.success) return { error: "That didn't work. Reload the page and try again." };
  try { await removeDevice(parsed.data); } catch { return { error: "That didn't save. Try again in a moment." }; }
  revalidatePath("/alerts");
  return { done: "Alerts are off for that device." };
}
