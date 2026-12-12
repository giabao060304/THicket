BEGIN;

ALTER TABLE "staff_assignments"
    ADD COLUMN "period" TEXT,
    ADD COLUMN "clocked_in_at" TIMESTAMPTZ(6),
    ADD COLUMN "clocked_out_at" TIMESTAMPTZ(6),
    ADD CONSTRAINT "staff_assignment_period_check" CHECK ("period" IN ('MORNING', 'AFTERNOON', 'EVENING')),
    ADD CONSTRAINT "staff_assignment_attendance_check" CHECK (
      "clocked_out_at" IS NULL OR ("clocked_in_at" IS NOT NULL AND "clocked_out_at" >= "clocked_in_at")
    );

COMMIT;
