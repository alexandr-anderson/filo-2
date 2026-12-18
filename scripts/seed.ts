import { seedDatabase } from '../src/lib/db/index';

console.log(seedDatabase()
  ? 'Добавлен демонстрационный каталог Filó.'
  : 'Без изменений. Каталог уже заполнен или демонстрационные данные отключены.');
