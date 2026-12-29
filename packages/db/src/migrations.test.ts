import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { RLS_REQUIRED_TABLES, validateMigrationSet, type MigrationFile } from "./index";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
function realMigrations(): MigrationFile[] {
  return readdirSync(migrationsDir).filter(n => n.endsWith(".sql")).sort()
    .map(name => ({ name, content: readFileSync(join(migrationsDir, name), "utf8") }));
}

describe("migration set", () => {
  it("real migrations exist, are ordered, enable RLS everywhere, keep invariants", () => {
    const files = realMigrations();
    expect(files.map(f => f.name)).toEqual([
      "0001_init.sql", "0002_phase1.sql", "0003_hardening.sql",
      "0004_photos_address_pins.sql", "0005_full_functionality.sql",
      "0006_build_all.sql", "0007_photo_permission_gate.sql",
      "0008_functional_launch.sql",
    ]);
    expect(validateMigrationSet(files)).toEqual([]);
    expect(RLS_REQUIRED_TABLES).toContain("poster_contacts");
  });
  it("catches gaps, duplicates, bad names and missing RLS", () => {
    expect(validateMigrationSet([])).toContain("migrations_missing");
    expect(validateMigrationSet([{ name: "0002_x.sql", content: "" }]))
      .toEqual(expect.arrayContaining([
        expect.stringContaining("migration_gap_or_out_of_order"),
        "rls_enable_statement_missing",
      ]));
    const dup = [
      { name: "0001_a.sql", content: "alter table listings enable row level security;" },
      { name: "0001_b.sql", content: "" },
    ];
    expect(validateMigrationSet(dup)).toContain("migration_duplicate_numbers");
    expect(validateMigrationSet([{ name: "init.sql", content: "" }]))
      .toContain("migration_bad_name:init.sql");
  });
  it("commented-out RLS does not count", () => {
    const files = [{ name: "0001_a.sql",
      content: "-- alter table listings enable row level security;\ncreate table listings (id int);" }];
    expect(validateMigrationSet(files)).toContain("rls_enable_statement_missing");
  });
});
