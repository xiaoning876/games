async (page) => {
  await page.reload();

  const layout = await page.evaluate(() => {
    const rectOf = (selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    };

    return {
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      document: {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
      },
      horizontalOverflow:
        document.documentElement.scrollWidth > window.innerWidth,
      canvas: rectOf("#gameCanvas"),
      startButton: rectOf("#primaryButton"),
      dpad: rectOf(".dpad")
    };
  });

  await page.getByRole("button", { name: "向上" }).click();
  await page.waitForTimeout(40);
  const dpadStart = {
    overlayHidden: await page
      .locator("#gameOverlay")
      .evaluate((node) => node.classList.contains("is-hidden")),
    pauseDisabled: await page.locator("#pauseButton").isDisabled(),
    liveStatus: await page.locator("#liveStatus").textContent()
  };

  await page.getByRole("button", { name: "暂停游戏" }).click();
  const paused = {
    heading: await page.locator("#overlayTitle").textContent(),
    primaryLabel: await page.locator("#primaryButton").textContent(),
    pauseLabel: await page.locator("#pauseButton").getAttribute("aria-label")
  };

  await page.reload();
  await page.locator("#gameCanvas").evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const makeTouch = (x, y) =>
      new Touch({
        identifier: 1,
        target: canvas,
        clientX: x,
        clientY: y,
        radiusX: 2,
        radiusY: 2
      });
    const start = makeTouch(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const end = makeTouch(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2 - 60
    );

    canvas.dispatchEvent(
      new TouchEvent("touchstart", {
        bubbles: true,
        cancelable: true,
        touches: [start],
        targetTouches: [start],
        changedTouches: [start]
      })
    );
    canvas.dispatchEvent(
      new TouchEvent("touchend", {
        bubbles: true,
        cancelable: true,
        touches: [],
        targetTouches: [],
        changedTouches: [end]
      })
    );
  });
  await page.waitForTimeout(40);
  const swipeStart = {
    overlayHidden: await page
      .locator("#gameOverlay")
      .evaluate((node) => node.classList.contains("is-hidden")),
    pauseDisabled: await page.locator("#pauseButton").isDisabled(),
    liveStatus: await page.locator("#liveStatus").textContent()
  };
  await page.getByRole("button", { name: "暂停游戏" }).click();

  return { layout, dpadStart, paused, swipeStart };
}
