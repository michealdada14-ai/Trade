declare module "web-push" {
  export class WebPushError extends Error { statusCode: number }
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function sendNotification(
    device: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string,
    options: { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL: number; urgency: "high" | "normal"; timeout: number },
  ): Promise<{ statusCode: number }>;
}
