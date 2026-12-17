import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media_locales" ALTER COLUMN "alt" DROP NOT NULL;
  ALTER TABLE "categories_locales" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "products_facts_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "products_key_ingredients_locales" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "products_key_ingredients_locales" ALTER COLUMN "what_it_does" DROP NOT NULL;
  ALTER TABLE "products_benefits_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "products_benefits_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "products_how_to_use_steps_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "products_how_to_use_steps_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "products_locales" ALTER COLUMN "pack_name" DROP NOT NULL;
  ALTER TABLE "_products_v_version_facts_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "_products_v_version_key_ingredients_locales" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "_products_v_version_key_ingredients_locales" ALTER COLUMN "what_it_does" DROP NOT NULL;
  ALTER TABLE "_products_v_version_benefits_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "_products_v_version_benefits_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "_products_v_version_how_to_use_steps_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "_products_v_version_how_to_use_steps_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "_products_v_locales" ALTER COLUMN "version_pack_name" DROP NOT NULL;
  ALTER TABLE "routines_locales" ALTER COLUMN "name" DROP NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media_locales" ALTER COLUMN "alt" SET NOT NULL;
  ALTER TABLE "categories_locales" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "products_facts_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "products_key_ingredients_locales" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "products_key_ingredients_locales" ALTER COLUMN "what_it_does" SET NOT NULL;
  ALTER TABLE "products_benefits_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "products_benefits_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "products_how_to_use_steps_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "products_how_to_use_steps_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "products_locales" ALTER COLUMN "pack_name" SET NOT NULL;
  ALTER TABLE "_products_v_version_facts_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "_products_v_version_key_ingredients_locales" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "_products_v_version_key_ingredients_locales" ALTER COLUMN "what_it_does" SET NOT NULL;
  ALTER TABLE "_products_v_version_benefits_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "_products_v_version_benefits_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "_products_v_version_how_to_use_steps_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "_products_v_version_how_to_use_steps_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "_products_v_locales" ALTER COLUMN "version_pack_name" SET NOT NULL;
  ALTER TABLE "routines_locales" ALTER COLUMN "name" SET NOT NULL;`)
}
