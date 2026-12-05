// События сезона: погода и опрыскивание. Одновременно идёт не больше одного события,
// чтобы потерю можно было однозначно приписать его причине.
const SimulationEvents = (() => {
  const RANDOM_EVENT_CHANCE_PER_DAY = 0.15;
  const FIRST_RANDOM_EVENT_DAY = 3;
  // Цветок, раскрывшийся в последний день события, отцветает на следующий день:
  // только тогда видно, дал ли он боб. Итог события подводим после этой паузы.
  const SETTLE_DAYS = 1;

  const EVENT_TYPES = {
    rain: {
      title: 'Дождь',
      icon: '🌧️',
      durationDays: 2,
      flightFactor: 0,
      cause: 'В дождь пчёлы не вылетают из ульев, цветки остаются без посещений.',
    },
    wind: {
      title: 'Сильный ветер',
      icon: '💨',
      durationDays: 1,
      flightFactor: 0.4,
      cause: 'В сильный ветер пчёлам трудно держаться у цветков: вылетов меньше.',
    },
    heat: {
      title: 'Жара',
      icon: '🌡️',
      durationDays: 3,
      flightFactor: 0.6,
      isHeat: true,
      cause: 'В жару пчёлы летают только утром и вечером, а часть бобов не наливает семя.',
    },
    frost: {
      title: 'Заморозок',
      icon: '❄️',
      durationDays: 1,
      flightFactor: 0.3,
      isFrost: true,
      cause: 'Ночной заморозок повреждает раскрытые цветки: они уже не дадут боб.',
    },
    pesticide: {
      title: 'Опрыскивание соседнего поля',
      icon: '☠️',
      durationDays: 1,
      flightFactor: 1,
      beeSurvival: 0.5,
      cause: 'Ветер сносит пестицид на участки: часть пчёл-сборщиц погибает до конца сезона.',
    },
  };

  const NORMAL_CONDITIONS = { flightFactor: 1, isFrost: false, isHeat: false };

  function createTracker() {
    return { activeEvent: null };
  }

  function startEvent(tracker, typeId, firstDay) {
    tracker.activeEvent = {
      typeId,
      type: EVENT_TYPES[typeId],
      firstDay,
      remainingDays: EVENT_TYPES[typeId].durationDays,
      settleDaysLeft: SETTLE_DAYS,
      lastDay: null,
      lostVisitsByPlot: {},
      frozenByPlot: {},
      lostSeedsByPlot: {},
    };
    return tracker.activeEvent;
  }

  function pickRandomEventType(random) {
    const typeIds = Object.keys(EVENT_TYPES);
    return typeIds[Math.floor(random() * typeIds.length)];
  }

  function shouldStartRandomEvent(tracker, day, random) {
    const isTooEarly = day < FIRST_RANDOM_EVENT_DAY;
    return !tracker.activeEvent && !isTooEarly && random() < RANDOM_EVENT_CHANCE_PER_DAY;
  }

  function isWeatherActive(tracker) {
    return Boolean(tracker.activeEvent) && tracker.activeEvent.remainingDays > 0;
  }

  function getConditions(tracker) {
    if (!isWeatherActive(tracker)) {
      return NORMAL_CONDITIONS;
    }
    const { type } = tracker.activeEvent;
    return {
      flightFactor: type.flightFactor,
      isFrost: Boolean(type.isFrost),
      isHeat: Boolean(type.isHeat),
    };
  }

  function addToTotal(totals, key, amount) {
    totals[key] = (totals[key] || 0) + amount;
  }

  /** Записывает вклад прошедшего дня и возвращает событие, если оно закончилось. */
  function recordDay(tracker, dayReport) {
    const event = tracker.activeEvent;
    if (!event) {
      return null;
    }
    const isWeatherDay = event.remainingDays > 0;
    Object.entries(dayReport.plots).forEach(([plotId, report]) => {
      if (isWeatherDay) {
        addToTotal(event.lostVisitsByPlot, plotId, report.baselineVisits - report.visits);
        addToTotal(event.frozenByPlot, plotId, report.frozenCount);
      }
      addToTotal(event.lostSeedsByPlot, plotId, report.lostSeeds);
    });
    if (isWeatherDay) {
      event.remainingDays -= 1;
      event.lastDay = dayReport.day;
      return null;
    }
    event.settleDaysLeft -= 1;
    if (event.settleDaysLeft > 0) {
      return null;
    }
    tracker.activeEvent = null;
    return event;
  }

  return {
    EVENT_TYPES,
    createTracker,
    startEvent,
    pickRandomEventType,
    shouldStartRandomEvent,
    isWeatherActive,
    getConditions,
    recordDay,
  };
})();
