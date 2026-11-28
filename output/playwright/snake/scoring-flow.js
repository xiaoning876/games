async (page) => {
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });

  await page.keyboard.press("r");
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(180);
  await page.keyboard.press("ArrowRight");

  let score = "0";
  let polls = 0;
  for (let index = 0; index < 20; index += 1) {
    await page.waitForTimeout(100);
    polls += 1;
    score = await page.locator("#scoreValue").textContent();
    if (score !== "0") {
      await page.keyboard.press("p");
      break;
    }
  }

  return {
    score,
    best: await page.locator("#bestValue").textContent(),
    pauseLabel: await page
      .getByRole("button", { name: "继续游戏" })
      .getAttribute("aria-label"),
    overlayHeading: await page.locator("#overlayTitle").textContent(),
    overlayHidden: await page
      .locator("#gameOverlay")
      .evaluate((node) => node.classList.contains("is-hidden")),
    liveStatus: await page.locator("#liveStatus").textContent(),
    polls
  };
}
