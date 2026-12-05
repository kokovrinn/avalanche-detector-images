import { expect, test } from "@playwright/test";

test("loads the ONNX model and classifies the four held-out examples", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByText("Model ready")).toBeVisible({ timeout: 180_000 });

  const examples = [
    { button: /Try the No avalanche/i, verdict: "No avalanche detected", detail: "below the" },
    { button: /Try the Glide/i, verdict: "Avalanche signature detected", detail: "Glide avalanche" },
    { button: /Try the Loose/i, verdict: "Avalanche signature detected", detail: "Loose-snow avalanche" },
    { button: /Try the Slab/i, verdict: "Avalanche signature detected", detail: "Slab avalanche" },
  ];

  for (const example of examples) {
    await page.getByRole("button", { name: example.button }).click();
    await expect(page.locator(".verdict-label")).toHaveText(example.verdict);
    await expect(page.locator(".verdict-detail")).toContainText(example.detail);
    await expect(page.locator(".score-value")).not.toHaveText("0.0%");
    await expect(page.locator(".probability-value")).toHaveCount(4);
  }

  expect(consoleErrors).toEqual([]);
});

test("keeps the mobile layout inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Read the mountain/i })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
