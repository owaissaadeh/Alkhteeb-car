-- الفنيون يصبحون «موظفون» مع الحفاظ على بياناتهم
ALTER TABLE "Technician" RENAME TO "Employee";
ALTER INDEX "Technician_pkey" RENAME TO "Employee_pkey";
ALTER SEQUENCE "Technician_id_seq" RENAME TO "Employee_id_seq";
ALTER TABLE "Employee" ADD COLUMN "jobTitle" TEXT NOT NULL DEFAULT 'فني',
ADD COLUMN "isTechnician" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "baseSalary" DECIMAL(12,3) NOT NULL DEFAULT 0,
ADD COLUMN "hireDate" TIMESTAMP(3),
ADD COLUMN "notes" TEXT;

CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DONE', 'CANCELLED');

CREATE TABLE "Appointment" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "customerId" INTEGER,
    "vehicleId" INTEGER,
    "employeeId" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Appointment_startsAt_idx" ON "Appointment"("startsAt");
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
