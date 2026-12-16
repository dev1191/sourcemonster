import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL);
try {
  await sql`ALTER TABLE projects RENAME TO products`;
  console.log('Renamed projects -> products');
  await sql`ALTER TABLE project_media RENAME TO product_media`;
  console.log('Renamed project_media -> product_media');
  await sql`ALTER TABLE project_change_logs RENAME TO product_change_logs`;
  console.log('Renamed project_change_logs -> product_change_logs');
  await sql`ALTER TABLE project_pricing_plans RENAME TO product_pricing_plans`;
  console.log('Renamed project_pricing_plans -> product_pricing_plans');
  await sql`ALTER TABLE project_addons RENAME TO product_addons`;
  console.log('Renamed project_addons -> product_addons');
  await sql`ALTER TABLE project_addon_media RENAME TO product_addon_media`;
  console.log('Renamed project_addon_media -> product_addon_media');
  await sql`ALTER TABLE project_addon_change_logs RENAME TO product_addon_change_logs`;
  console.log('Renamed project_addon_change_logs -> product_addon_change_logs');
  console.log('All tables renamed successfully');
} catch(e) {
  console.error('Error:', e.message);
} finally {
  await sql.end();
}
