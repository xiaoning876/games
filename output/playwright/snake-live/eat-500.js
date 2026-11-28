async (page) => {
  await page.bringToFront();
  await page.getByRole("button", { name: "开始游戏" }).click();

  const result = await page.evaluate(async () => {
    const COLS = 22;
    const ROWS = 22;
    const targetScore = 500;
    const canvas = document.querySelector("#gameCanvas");
    const context = canvas.getContext("2d");
    const scoreNode = document.querySelector("#scoreValue");
    const overlay = document.querySelector("#gameOverlay");
    const overlayKicker = document.querySelector("#overlayKicker");
    const pauseButton = document.querySelector("#pauseButton");
    const sleep = (milliseconds) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds));

    const directionInfo = {
      up: { key: "ArrowUp", x: 0, y: -1 },
      down: { key: "ArrowDown", x: 0, y: 1 },
      left: { key: "ArrowLeft", x: -1, y: 0 },
      right: { key: "ArrowRight", x: 1, y: 0 }
    };

    function readBoard() {
      const { width, height } = canvas;
      const pixels = context.getImageData(0, 0, width, height).data;
      const cellWidth = width / COLS;
      const cellHeight = height / ROWS;
      const stride = Math.max(
        1,
        Math.floor(Math.min(cellWidth, cellHeight) / 12)
      );
      const greenThreshold = Math.max(8, Math.round(24 / stride));
      const snake = [];
      const foodCells = [];
      const headCandidates = [];

      function colorAt(x, y) {
        const offset = (y * width + x) * 4;
        return {
          red: pixels[offset],
          green: pixels[offset + 1],
          blue: pixels[offset + 2]
        };
      }

      for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
          const left = Math.ceil(x * cellWidth + cellWidth * 0.18);
          const right = Math.floor(x * cellWidth + cellWidth * 0.82);
          const top = Math.ceil(y * cellHeight + cellHeight * 0.18);
          const bottom = Math.floor(y * cellHeight + cellHeight * 0.82);
          const centerX = (x + 0.5) * cellWidth;
          const centerY = (y + 0.5) * cellHeight;
          let greenPixels = 0;
          let orangePixels = 0;
          let darkPixels = 0;
          let darkX = 0;
          let darkY = 0;
          let brightness = 0;

          for (let py = top; py <= bottom; py += stride) {
            for (let px = left; px <= right; px += stride) {
              const color = colorAt(px, py);
              const isGreen =
                color.green > 60 &&
                color.green > color.red * 1.1 &&
                color.green > color.blue * 1.05;
              const isOrange =
                color.red > 165 &&
                color.red > color.green * 1.06 &&
                color.green > color.blue * 1.12;
              const isDark =
                color.red < 38 &&
                color.green < 70 &&
                color.blue < 58;

              if (isGreen) {
                greenPixels += 1;
                brightness += color.red + color.green + color.blue;
              }
              if (isOrange) orangePixels += 1;
              if (
                isDark &&
                Math.hypot(px - centerX, py - centerY) <
                  Math.min(cellWidth, cellHeight) * 0.36
              ) {
                darkPixels += 1;
                darkX += px - centerX;
                darkY += py - centerY;
              }
            }
          }

          if (greenPixels >= greenThreshold) {
            snake.push({ x, y });
            headCandidates.push({
              x,
              y,
              score: darkPixels * 100000 + brightness,
              darkPixels,
              darkX,
              darkY
            });
          }
          if (orangePixels >= 2) foodCells.push({ x, y });
        }
      }

      headCandidates.sort((a, b) => b.score - a.score);
      const headCandidate = headCandidates[0] || null;
      let head = headCandidate
        ? { x: headCandidate.x, y: headCandidate.y }
        : null;

      if (!head && snake.length) head = snake[0];

      const food = foodCells.length ? foodCells[0] : null;
      return {
        head,
        food,
        snake,
        score: Number(scoreNode.textContent),
        overlayHidden: overlay.classList.contains("is-hidden"),
        overlayKicker: overlayKicker.textContent
      };
    }

    function bodyKey(x, y) {
      return `${x},${y}`;
    }

    function choosePathStep(state) {
      const body = new Set(
        state.snake
          .filter(
            (segment) =>
              segment.x !== state.head.x || segment.y !== state.head.y
          )
          .map((segment) => bodyKey(segment.x, segment.y))
      );
      const queue = [{ x: state.head.x, y: state.head.y }];
      const visited = new Set([bodyKey(state.head.x, state.head.y)]);
      const previous = new Map();

      while (queue.length) {
        const current = queue.shift();
        if (current.x === state.food.x && current.y === state.food.y) {
          let step = current;
          while (true) {
            const prior = previous.get(bodyKey(step.x, step.y));
            if (!prior) return null;
            if (
              prior.x === state.head.x &&
              prior.y === state.head.y
            ) {
              return { x: step.x, y: step.y };
            }
            step = prior;
          }
        }

        for (const direction of Object.values(directionInfo)) {
          const next = {
            x: current.x + direction.x,
            y: current.y + direction.y
          };
          const nextKey = bodyKey(next.x, next.y);
          if (
            next.x < 0 ||
            next.x >= COLS ||
            next.y < 0 ||
            next.y >= ROWS ||
            visited.has(nextKey) ||
            body.has(nextKey)
          ) {
            continue;
          }
          visited.add(nextKey);
          previous.set(nextKey, current);
          queue.push(next);
        }
      }

      return null;
    }

    function chooseSurvivalStep(state) {
      const body = new Set(
        state.snake.map((segment) => bodyKey(segment.x, segment.y))
      );
      const options = Object.values(directionInfo)
        .map((direction) => ({
          direction,
          x: state.head.x + direction.x,
          y: state.head.y + direction.y
        }))
        .filter(
          (option) =>
            option.x >= 0 &&
            option.x < COLS &&
            option.y >= 0 &&
            option.y < ROWS &&
            !body.has(bodyKey(option.x, option.y))
        );

      if (!options.length) return null;

      let best = null;
      for (const option of options) {
        const queue = [{ x: option.x, y: option.y }];
        const visited = new Set([bodyKey(option.x, option.y)]);
        let area = 0;

        while (queue.length && area < 100) {
          const current = queue.shift();
          area += 1;
          for (const direction of Object.values(directionInfo)) {
            const next = {
              x: current.x + direction.x,
              y: current.y + direction.y
            };
            const nextKey = bodyKey(next.x, next.y);
            if (
              next.x < 0 ||
              next.x >= COLS ||
              next.y < 0 ||
              next.y >= ROWS ||
              visited.has(nextKey) ||
              body.has(nextKey)
            ) {
              continue;
            }
            visited.add(nextKey);
            queue.push(next);
          }
        }

        if (!best || area > best.area) best = { ...option, area };
      }

      return best;
    }

    function directionToKey(direction) {
      return Object.keys(directionInfo).find((name) => {
        const candidate = directionInfo[name];
        return candidate.x === direction.x && candidate.y === direction.y;
      });
    }

    const startedAt = performance.now();
    let lastHead = "";
    let steps = 0;

    while (performance.now() - startedAt < 180000) {
      const state = readBoard();
      if (state.score >= targetScore) {
        pauseButton.click();
        return {
          reached: true,
          score: state.score,
          steps,
          elapsedMs: Math.round(performance.now() - startedAt)
        };
      }
      if (!state.overlayHidden) {
        return {
          reached: false,
          reason: state.overlayKicker,
          score: state.score,
          steps
        };
      }
      if (!state.head || !state.food) {
        await sleep(5);
        continue;
      }

      const headKey = bodyKey(state.head.x, state.head.y);
      if (headKey === lastHead) {
        await sleep(3);
        continue;
      }
      lastHead = headKey;
      steps += 1;

      const nextStep =
        choosePathStep(state) || chooseSurvivalStep(state);
      if (!nextStep) {
        pauseButton.click();
        return {
          reached: false,
          reason: "No safe move",
          score: state.score,
          steps
        };
      }

      const direction = {
        x: nextStep.x - state.head.x,
        y: nextStep.y - state.head.y
      };
      const directionName = directionToKey(direction);
      if (!directionName) {
        pauseButton.click();
        return {
          reached: false,
          reason: "Invalid direction",
          score: state.score,
          steps
        };
      }

      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: directionInfo[directionName].key,
          bubbles: true,
          cancelable: true
        })
      );

      await sleep(2);
    }

    pauseButton.click();
    return {
      reached: false,
      reason: "Timeout",
      score: Number(scoreNode.textContent),
      steps
    };
  });

  if (result.reached) {
    await page.waitForTimeout(150);
    await page.screenshot({
      path: "eat-500.png",
      fullPage: true
    });
  }

  return result;
}
