// Рисует поле на canvas: три участка, соцветия по состоянию цветков, ульи, пчёлы и погоду.
// Пчёлы — визуализация: 1 точка ≈ 1 пчела-сборщица. Счёт посещений ведёт модель, а не точки.
const SimulationRenderer = (() => {
  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 560;
  const PLOT_TOP = 200;
  const PLOT_HEIGHT = 290;
  const PLOT_WIDTH = 280;
  const PLOT_GAP = 30;
  const PLOT_LEFT = 30;
  const RACEME_TOP_PADDING = 24;
  const CONE_HEIGHT = 32;
  const CONE_BASE_WIDTH = 16;
  const CONE_SEGMENTS = 8;
  const BEE_SPEED_PX_PER_S = 140;
  const BEE_FEEDING_S = 0.7;
  const MAX_VISIBLE_BEES_PER_PLOT = 40;
  const GRAVITY_PX_PER_S2 = 300;

  const STATE_COLORS = {
    bud: '#b7c79e',
    open: '#d24f86',
    pod: '#5f7f22',
    emptyPod: '#b7a35a',
    withered: '#8b6b4a',
    frozen: '#8fb0c8',
  };
  const SKY_COLORS = {
    normal: '#cfe8f2',
    rain: '#9aa8b2',
    wind: '#c3d6df',
    heat: '#f4dcae',
    frost: '#dfeaf3',
    pesticide: '#c9d1b8',
  };

  // ---------- Геометрия ----------

  function getPlotX(plotIndex) {
    return PLOT_LEFT + plotIndex * (PLOT_WIDTH + PLOT_GAP);
  }

  function getRacemePosition(plotIndex, raceme) {
    const cellWidth = PLOT_WIDTH / SimulationModel.RACEME_COLUMNS;
    const cellHeight = (PLOT_HEIGHT - RACEME_TOP_PADDING) / SimulationModel.RACEME_ROWS;
    return {
      x: getPlotX(plotIndex) + cellWidth * (raceme.column + 0.5),
      baseY: PLOT_TOP + RACEME_TOP_PADDING + cellHeight * (raceme.row + 1) - 6,
    };
  }

  function getHivePosition(hiveIndex) {
    const apiaryX = getPlotX(1);
    return { x: apiaryX + 20 + hiveIndex * 42, y: PLOT_TOP + PLOT_HEIGHT + 14 };
  }

  /** Находит соцветие под точкой клика (координаты canvas). */
  function findRacemeAt(simulation, x, y) {
    const cellWidth = PLOT_WIDTH / SimulationModel.RACEME_COLUMNS;
    for (const [plotIndex, plot] of simulation.plots.entries()) {
      for (const raceme of plot.racemes) {
        const position = getRacemePosition(plotIndex, raceme);
        const isInside = Math.abs(x - position.x) < cellWidth / 2 &&
          y > position.baseY - CONE_HEIGHT - 20 && y < position.baseY + 6;
        if (isInside) {
          return { plot, raceme };
        }
      }
    }
    return null;
  }

  // ---------- Пейзаж и участки ----------

  function drawLandscape(context, weatherKey) {
    context.fillStyle = SKY_COLORS[weatherKey];
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    context.fillStyle = '#7d93a3';
    context.beginPath();
    context.moveTo(0, 170);
    context.lineTo(160, 60);
    context.lineTo(300, 160);
    context.lineTo(470, 40);
    context.lineTo(660, 165);
    context.lineTo(800, 80);
    context.lineTo(960, 170);
    context.closePath();
    context.fill();
    context.fillStyle = '#8fb35a';
    context.fillRect(0, 165, CANVAS_WIDTH, CANVAS_HEIGHT - 165);
  }

  function drawPlotBase(context, plot, plotIndex) {
    const x = getPlotX(plotIndex);
    context.fillStyle = '#6c9a43';
    context.strokeStyle = '#4d7330';
    context.lineWidth = 2;
    context.setLineDash([6, 6]);
    context.fillRect(x, PLOT_TOP, PLOT_WIDTH, PLOT_HEIGHT);
    context.strokeRect(x, PLOT_TOP, PLOT_WIDTH, PLOT_HEIGHT);
    context.setLineDash([]);
    context.fillStyle = '#173d2e';
    context.font = '600 17px "Segoe UI", system-ui, sans-serif';
    context.fillText(plot.title, x, PLOT_TOP - 10);
  }

  function drawNet(context, plotIndex) {
    const x = getPlotX(plotIndex);
    const meshStepPx = 14;
    context.save();
    context.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    context.lineWidth = 1;
    context.beginPath();
    for (let offset = -PLOT_HEIGHT; offset < PLOT_WIDTH; offset += meshStepPx) {
      context.moveTo(x + offset, PLOT_TOP);
      context.lineTo(x + offset + PLOT_HEIGHT, PLOT_TOP + PLOT_HEIGHT);
      context.moveTo(x + offset + PLOT_HEIGHT, PLOT_TOP);
      context.lineTo(x + offset, PLOT_TOP + PLOT_HEIGHT);
    }
    context.rect(x, PLOT_TOP, PLOT_WIDTH, PLOT_HEIGHT);
    context.clip();
    context.stroke();
    context.restore();
  }

  function getSegmentColor(raceme, segmentIndex) {
    const floretsPerSegment = SimulationModel.FLORETS_PER_RACEME / CONE_SEGMENTS;
    const segmentFlorets = raceme.florets.slice(
      segmentIndex * floretsPerSegment, (segmentIndex + 1) * floretsPerSegment);
    const counts = {};
    segmentFlorets.forEach((floret) => { counts[floret.state] = (counts[floret.state] || 0) + 1; });
    const dominantState = Object.keys(counts).sort((first, second) => counts[second] - counts[first])[0];
    return STATE_COLORS[dominantState];
  }

  function drawRaceme(context, raceme, position, isSelected) {
    const { x, baseY } = position;
    context.strokeStyle = '#3f6b2a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, baseY);
    context.lineTo(x, baseY - 14);
    context.stroke();

    const segmentHeight = CONE_HEIGHT / CONE_SEGMENTS;
    for (let segment = 0; segment < CONE_SEGMENTS; segment++) {
      const bottomY = baseY - 14 - segment * segmentHeight;
      const bottomHalf = (CONE_BASE_WIDTH / 2) * (1 - segment / CONE_SEGMENTS) + 2;
      const topHalf = (CONE_BASE_WIDTH / 2) * (1 - (segment + 1) / CONE_SEGMENTS) + 2;
      context.fillStyle = getSegmentColor(raceme, segment);
      context.beginPath();
      context.moveTo(x - bottomHalf, bottomY);
      context.lineTo(x + bottomHalf, bottomY);
      context.lineTo(x + topHalf, bottomY - segmentHeight);
      context.lineTo(x - topHalf, bottomY - segmentHeight);
      context.closePath();
      context.fill();
    }
    if (isSelected) {
      context.strokeStyle = '#e2ad3b';
      context.lineWidth = 3;
      context.strokeRect(x - 16, baseY - CONE_HEIGHT - 22, 32, CONE_HEIGHT + 28);
    }
  }

  function drawHives(context, hiveCount) {
    for (let hiveIndex = 0; hiveIndex < hiveCount; hiveIndex++) {
      const { x, y } = getHivePosition(hiveIndex);
      context.fillStyle = '#d9952a';
      context.fillRect(x, y, 30, 22);
      context.fillStyle = '#a4482f';
      context.fillRect(x - 3, y - 5, 36, 6);
      context.fillStyle = '#3b2a17';
      context.fillRect(x + 10, y + 15, 10, 4);
    }
  }

  // ---------- Погода ----------

  function drawWeather(context, weatherKey, timeS) {
    context.save();
    if (weatherKey === 'rain') {
      context.strokeStyle = 'rgba(40, 70, 110, 0.5)';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let drop = 0; drop < 140; drop++) {
        const x = (drop * 67 + timeS * 40) % CANVAS_WIDTH;
        const y = (drop * 131 + timeS * 600) % CANVAS_HEIGHT;
        context.moveTo(x, y);
        context.lineTo(x - 4, y + 14);
      }
      context.stroke();
    }
    if (weatherKey === 'wind') {
      context.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      context.lineWidth = 2;
      context.beginPath();
      for (let streak = 0; streak < 18; streak++) {
        const x = (streak * 173 + timeS * 500) % (CANVAS_WIDTH + 200) - 100;
        const y = 40 + ((streak * 89) % 480);
        context.moveTo(x, y);
        context.lineTo(x + 70, y);
      }
      context.stroke();
    }
    if (weatherKey === 'heat') {
      context.fillStyle = 'rgba(240, 150, 40, 0.12)';
      context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    if (weatherKey === 'frost') {
      context.fillStyle = 'rgba(200, 225, 245, 0.35)';
      context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      context.fillStyle = '#ffffff';
      for (let flake = 0; flake < 80; flake++) {
        const x = (flake * 97) % CANVAS_WIDTH;
        const y = (flake * 53 + timeS * 30) % CANVAS_HEIGHT;
        context.fillRect(x, y, 3, 3);
      }
    }
    if (weatherKey === 'pesticide') {
      const cloudX = CANVAS_WIDTH - ((timeS * 60) % (CANVAS_WIDTH + 400));
      context.fillStyle = 'rgba(120, 140, 60, 0.35)';
      context.beginPath();
      context.ellipse(cloudX, 260, 220, 90, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  // ---------- Пчёлы ----------

  function createBeeSwarm() {
    return { bees: [] };
  }

  function pickTarget(simulation, plotIndex, random) {
    const plot = simulation.plots[plotIndex];
    const blooming = plot.racemes.filter((raceme) =>
      raceme.florets.some((floret) => floret.state === SimulationModel.FLORET_STATE.OPEN));
    if (blooming.length === 0) {
      return null;
    }
    const raceme = blooming[Math.floor(random() * blooming.length)];
    const position = getRacemePosition(plotIndex, raceme);
    return { x: position.x + (random() - 0.5) * 8, y: position.baseY - 30 + random() * 12 };
  }

  function getHome(plotIndex, simulation, random) {
    const plot = simulation.plots[plotIndex];
    if (plot.hasHives && simulation.hiveCount > 0) {
      const hive = getHivePosition(Math.floor(random() * simulation.hiveCount));
      return { x: hive.x + 15, y: hive.y + 15 };
    }
    // Дикие опылители прилетают с края поля.
    return { x: getPlotX(plotIndex) + random() * PLOT_WIDTH, y: PLOT_TOP + PLOT_HEIGHT + 60 };
  }

  function getTargetBeeCount(plot, simulation, flightFactor) {
    const hasOpenFlowers = SimulationModel.countBloomingRacemes(plot) > 0;
    if (!hasOpenFlowers) {
      return 0;
    }
    const foragers = SimulationModel.getForagers(plot, simulation.hiveCount);
    return Math.min(MAX_VISIBLE_BEES_PER_PLOT, Math.round(foragers * flightFactor));
  }

  function balanceSwarm(swarm, simulation, flightFactor, random) {
    simulation.plots.forEach((plot, plotIndex) => {
      const activeBees = swarm.bees.filter((bee) =>
        bee.plotIndex === plotIndex && bee.state !== 'leaving' && bee.state !== 'falling');
      const targetCount = getTargetBeeCount(plot, simulation, flightFactor);
      for (let index = activeBees.length; index < targetCount; index++) {
        const home = getHome(plotIndex, simulation, random);
        swarm.bees.push({ plotIndex, home, x: home.x, y: home.y, target: null,
          state: 'flying', timerS: 0 });
      }
      activeBees.slice(targetCount).forEach((bee) => { bee.state = 'leaving'; });
    });
  }

  /** Опрыскивание: доля летающих пчёл падает на землю. */
  function dropBees(swarm, survivalShare, random) {
    swarm.bees.forEach((bee) => {
      if (bee.state !== 'falling' && random() > survivalShare) {
        bee.state = 'falling';
        bee.fallSpeed = 0;
      }
    });
  }

  function moveTowards(bee, point, stepPx) {
    const deltaX = point.x - bee.x;
    const deltaY = point.y - bee.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance <= stepPx) {
      bee.x = point.x;
      bee.y = point.y;
      return true;
    }
    bee.x += (deltaX / distance) * stepPx;
    bee.y += (deltaY / distance) * stepPx;
    return false;
  }

  function updateBee(bee, simulation, deltaS, random) {
    const stepPx = BEE_SPEED_PX_PER_S * deltaS;
    if (bee.state === 'falling') {
      bee.fallSpeed += GRAVITY_PX_PER_S2 * deltaS;
      bee.y += bee.fallSpeed * deltaS;
      return bee.y < CANVAS_HEIGHT;
    }
    if (bee.state === 'leaving') {
      return !moveTowards(bee, bee.home, stepPx);
    }
    if (bee.state === 'feeding') {
      bee.timerS -= deltaS;
      if (bee.timerS <= 0) {
        bee.state = 'flying';
        bee.target = null;
      }
      return true;
    }
    bee.target = bee.target || pickTarget(simulation, bee.plotIndex, random);
    if (!bee.target) {
      bee.state = 'leaving';
      return true;
    }
    if (moveTowards(bee, bee.target, stepPx)) {
      bee.state = 'feeding';
      bee.timerS = BEE_FEEDING_S;
    }
    return true;
  }

  function updateSwarm(swarm, simulation, deltaS, random) {
    swarm.bees = swarm.bees.filter((bee) => updateBee(bee, simulation, deltaS, random));
  }

  function drawBees(context, swarm, timeS) {
    swarm.bees.forEach((bee, index) => {
      const wobbleY = bee.state === 'feeding' ? 0 : Math.sin(timeS * 12 + index) * 2;
      context.fillStyle = bee.state === 'falling' ? '#6b6b6b' : '#f2b632';
      context.beginPath();
      context.ellipse(bee.x, bee.y + wobbleY, 5, 3.5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2b2116';
      context.fillRect(bee.x - 1, bee.y + wobbleY - 3.5, 2, 7);
      context.fillStyle = 'rgba(255, 255, 255, 0.8)';
      context.beginPath();
      context.ellipse(bee.x, bee.y + wobbleY - 5, 3, 2, 0, 0, Math.PI * 2);
      context.fill();
    });
  }

  // ---------- Кадр ----------

  /** Рисует один кадр. view: { simulation, swarm, weatherKey, selectedRaceme, timeS }. */
  function drawFrame(context, view) {
    const { simulation, swarm, weatherKey, selectedRaceme, timeS } = view;
    drawLandscape(context, weatherKey);
    simulation.plots.forEach((plot, plotIndex) => {
      drawPlotBase(context, plot, plotIndex);
      plot.racemes.forEach((raceme) => {
        drawRaceme(context, raceme, getRacemePosition(plotIndex, raceme), raceme === selectedRaceme);
      });
      if (plot.isNetted) {
        drawNet(context, plotIndex);
      }
    });
    drawHives(context, simulation.hiveCount);
    drawBees(context, swarm, timeS);
    drawWeather(context, weatherKey, timeS);
  }

  return {
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    STATE_COLORS,
    createBeeSwarm,
    balanceSwarm,
    dropBees,
    updateSwarm,
    drawFrame,
    findRacemeAt,
  };
})();
