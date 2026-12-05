// Точка входа: запускает все разделы после загрузки страницы.
document.addEventListener('DOMContentLoaded', () => {
  Illustration.drawSainfoinField();
  Tabs.init();
  FieldComparison.init();
  VisionDemo.init();
  Calculator.init();
});
