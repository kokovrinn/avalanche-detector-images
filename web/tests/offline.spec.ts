import { expect, test } from "@playwright/test";

test("serves the app and model from cache after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByText("Model ready")).toBeVisible({ timeout: 180_000 });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(
    async () => {
      const keys = await caches.keys();
      for (const key of keys) {
        const cache = await caches.open(key);
        const requests = await cache.keys();
        if (requests.some((request) => request.url.includes("avalanche_resnet50_int8.onnx"))) {
          return true;
        }
      }
      return false;
    },
    null,
    { timeout: 180_000 },
  );

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Read the mountain/i })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("Model ready")).toBeVisible({ timeout: 120_000 });
  await expect(page.locator(".github-link")).toBeVisible();
});
