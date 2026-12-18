import { z } from 'zod';

const order = z.int().min(-1_000_000).max(1_000_000);
const name = z.string().trim().min(1).max(120);
const short = z.string().trim().max(120);
const details = z.string().trim().max(8_000);
const contact = z.string().trim().max(500);
const id = z.string().max(64).regex(/^[A-Za-z0-9_-]+$/);
const price = z.int().min(0).max(100_000_000).nullable();
const image = z.string().max(180).regex(/^\/(images|media)\/[a-zA-Z0-9_-]+\.webp$/);

export const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const categorySchema = z.object({ id, name, sort: order });
export const productSchema = z.object({
  slug, name, categoryId: id, line: short, task: short, description: details,
  ingredients: details, usage: details, visible: z.boolean(), sort: order,
  images: z.array(image).max(20).refine(images => new Set(images).size === images.length),
  variants: z.array(z.object({
    sku: z.string().trim().max(64).regex(/^[\p{L}\d][\p{L}\d._/-]*$/u),
    volume: z.string().trim().min(1).max(64),
    retail: price, wholesale: price, available: z.boolean(),
  })).min(1).max(50),
});

export const settingsSchema = z.object({
  telegram: z.string().trim().regex(/^(?:@?[A-Za-z][A-Za-z0-9_]{4,31})?$/)
    .transform(value => value.replace(/^@/, '')),
  phone: z.string().trim().max(80).regex(/^[\d ()+.-]*$/),
  email: z.string().trim().max(254).pipe(z.union([z.literal(''), z.email()])),
  region: contact, warehouse: contact, hours: contact,
  delivery: details, payment: details, company: details, about: details,
  wholesaleMode: z.enum(['off', 'cart', 'sku']),
  threshold: z.int().min(1).max(1_000_000).nullable(),
  demo: z.boolean(),
}).refine(value => value.wholesaleMode === 'off' || value.threshold !== null, {
  path: ['threshold'],
});

const messages: Record<string, string> = {
  slug: 'Используйте латинские буквы в нижнем регистре, цифры и дефис в адресе товара.',
  name: 'Укажите название до 120 символов.',
  id: 'Проверьте код категории.',
  categoryId: 'Выберите категорию.',
  images: 'Выберите до 20 разных фото из каталога или загрузите их заново.',
  variants: 'Добавьте от 1 до 50 объёмов.',
  sku: 'Проверьте артикул. Допустимы буквы, цифры и знаки «.», «_», «/», «-».',
  volume: 'Укажите объём (до 64 символов).',
  sort: 'Порядок должен быть целым числом от −1 000 000 до 1 000 000.',
  retail: 'Укажите розничную цену в целых рублях от 0 до 100 000 000 или оставьте поле пустым.',
  wholesale: 'Укажите оптовую цену в целых рублях от 0 до 100 000 000 или оставьте поле пустым.',
  telegram: 'Укажите имя в Telegram без ссылки (от 5 до 32 символов) или оставьте поле пустым.',
  email: 'Проверьте электронную почту.',
  phone: 'Проверьте номер телефона.',
  threshold: 'Для опта нужен порог от 1 до 1 000 000 штук.',
};

export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const field = String(result.error.issues[0]?.path.findLast(item => typeof item === 'string'));
    throw new Error(Object.hasOwn(messages, field) ? messages[field] : 'Проверьте значения и длину полей.');
  }
  return result.data;
}
