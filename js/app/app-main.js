// Точка входа приложения. Разделы, которые слушают изменения журнала, подключаются
// раньше FieldComparison: его init() сразу рассылает первые данные.
document.addEventListener('DOMContentLoaded', () => {
  AppRouter.init();
  Dashboard.init();
  InsightsPage.init();
  ComparisonPage.init();
  DevelopmentPage.init();
  YieldPage.init();
  Reports.init();
  Economics.init();
  SettingsPage.init();
  FieldComparison.init();
  SimulationController.init();
  VisionDemo.init();
  Budget.init();
});
