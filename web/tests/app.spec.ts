import { expect, test } from "@playwright/test";

test("loads the ONNX model and classifies the four held-out examples", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByText("Model ready")).toBeVisible({ timeout: 180_000 });
  await expect(page.locator("#zones")).toBeVisible();
  await expect(page.locator(".zone-list li")).toHaveCount(11);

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

  const slider = page.locator("#detection-threshold");
  await expect(slider).toHaveValue("0.5");
  await slider.evaluate((element) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, "0.65");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator(".threshold-heading output")).toHaveText("0.65");
  await expect(page.locator(".score-note")).toContainText("0.65");

  const [pngDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PNG" }).click(),
  ]);
  expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);

  const [jsonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download JSON" }).click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/);

  // Regression: the heatmap canvas must redraw after switching back from Original.
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await page.getByRole("button", { name: "Heatmap", exact: true }).click();
  await expect(page.locator("canvas.result-canvas")).toBeVisible();
  const pixel = await page.evaluate(() => {
    const canvas = document.querySelector("canvas.result-canvas");
    if (!canvas) return null;
    const data = canvas.getContext("2d")?.getImageData(128, 128, 1, 1).data;
    return data ? Array.from(data) : null;
  });
  expect(pixel).not.toBeNull();
  expect(pixel?.slice(0, 3)).not.toEqual([0, 0, 0]);

  // Clearing from the photo overlay must return to the empty upload state and
  // must not move the viewport (the X used to call scrollIntoView).
  const clearButton = page.getByRole("button", { name: "Remove selected photo" });
  await clearButton.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const scrollBeforeClear = await page.evaluate(() => window.scrollY);
  await clearButton.click();
  await page.waitForTimeout(300);
  const scrollAfterClear = await page.evaluate(() => window.scrollY);
  expect(Math.abs(scrollAfterClear - scrollBeforeClear)).toBeLessThanOrEqual(1);
  await expect(page.locator(".dropzone-empty")).toContainText("Choose a photo");
  await expect(page.locator(".empty-state")).toContainText("Nothing to read yet");

  expect(consoleErrors).toEqual([]);
});

test("switches language, theme and font size and persists them", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ES" }).click();
  await expect(page.locator("h1")).toContainText("Lee la montaña");
  await expect(page.locator("#upload-title")).toHaveText("Sube una foto de montaña");

  await page.getByRole("button", { name: /Cambiar a modo claro/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  const before = await page.evaluate(() => document.documentElement.style.fontSize);
  await page.getByRole("button", { name: /Aumentar el tamaño de la letra/i }).click();
  const after = await page.evaluate(() => document.documentElement.style.fontSize);
  expect(after).not.toBe(before);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("h1")).toContainText("Lee la montaña");
  const persisted = await page.evaluate(() => document.documentElement.style.fontSize);
  expect(persisted).toBe(after);
});

test("shows the GitHub star count only when it is positive", async ({ page }) => {
  await page.route("https://api.github.com/repos/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ stargazers_count: 42 }),
    }),
  );
  await page.goto("/");
  await expect(page.locator(".github-link.has-stars")).toBeVisible();
  await expect(page.locator(".github-count")).toHaveText("42");
});

test("keeps the mobile layout inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Read the mountain/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Use camera" })).toBeVisible();
  await expect(page.locator('input[capture="environment"]')).toHaveCount(1);
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole("button", { name: /Increase font size/i }).click();
  }
  const scale = await page.evaluate(() => document.documentElement.style.fontSize);
  expect(scale).toBe("125%");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
