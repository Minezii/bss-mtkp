# Миграции PostgreSQL

Используйте Prisma CLI **6.19.2** из `package-lock.json` (обычная установка — `npm ci`). Явный конфиг `prisma/postgresql.config.ts` использует общую схему `prisma/schema.prisma` и историю `prisma/postgresql/`. Старая история в `prisma/migrations/` сохранена для справки: её нельзя применять к PostgreSQL. `npm run build` и `prisma generate` не применяют миграции.

Команды ниже запускаются из корня репозитория. Сконфигурируйте `DATABASE_URL` в окружении шага миграции: Prisma с явным конфигом не загружает `.env` сам. Проверьте имя базы и целевую схему `public` прежде, чем запускать команды. Используйте прямое подключение к PostgreSQL для DDL; не передавайте пароль в Git, логи и историю команд.

## Пустая база

Убедитесь, что целевая схема действительно пуста, и запустите отдельно от сборки:

```sh
npx --no-install prisma migrate deploy --config prisma/postgresql.config.ts
npx --no-install prisma migrate status --config prisma/postgresql.config.ts
```

`0_init_postgresql` создаёт структуру из замороженной схемы `95ce5a6ee64216baac5813df7f078ae5513ea513`. Следующая миграция добавляет nullable-поле `Review.hiddenAt` и индекс `Review_teacherId_hiddenAt_idx`. Это не импорт SQLite-данных.

## Существующая база

1. Сделайте резервную копию и проверьте восстановление. Сначала используйте восстановленную отдельную копию. Сверьте реальную структуру и содержимое `_prisma_migrations` только на чтение; также проверьте объекты, которые не покрывает Prisma (например, триггеры, представления и расширения). `migrate status` сам по себе не проверяет дрейф схемы.
2. Если в целевой схеме есть таблицы, но нет действующей истории миграций, сравните копию с точной **предыдущей** моделью, а не с моделью после модерации:

   ```sh
   # DATABASE_URL должен указывать на проверяемую копию.
   prior=$(mktemp)
   git show 95ce5a6ee64216baac5813df7f078ae5513ea513:prisma/schema.prisma > "$prior"
   npx --no-install prisma migrate diff --from-schema-datasource prisma/schema.prisma \
     --to-schema-datamodel "$prior" --exit-code
   rc=$?
   rm -f -- "$prior"
   test "$rc" -eq 0
   ```

3. Только при подтверждённом совпадении и отсутствии другой истории пометьте **только** базовую миграцию применённой сначала на копии, а затем испытайте обновление и сохранность отзывов:

   ```sh
   npx --no-install prisma migrate resolve --config prisma/postgresql.config.ts --applied 0_init_postgresql
   npx --no-install prisma migrate deploy --config prisma/postgresql.config.ts
   npx --no-install prisma migrate diff --from-schema-datasource prisma/schema.prisma \
     --to-schema-datamodel prisma/schema.prisma --exit-code
   ```

4. Если есть различия, уже присутствует `hiddenAt`, найдены записи другой истории либо есть неудачная миграция, **остановитесь** и разберите фактическое состояние. Не помечайте миграции применёнными вслепую. Нужен отдельный согласованный план без потери данных, испытанный на копии. Не используйте `db push` или `migrate reset` для исправления рабочей базы.
5. Переносите проверенный план на рабочую базу только после сверки её фактического состояния с копией и согласования окна миграции. Обычное создание индекса может блокировать запись в `Review`; проверьте длительность и доступы на репрезентативной копии. `migrate status` и проверка приложения после миграции обязательны.

[Документация Prisma v6: базовая миграция](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/baselining) · [Конфигурация Prisma v6](https://www.prisma.io/docs/orm/v6/reference/prisma-config-reference)
