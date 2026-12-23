-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SECRETARY';

-- AlterTable
ALTER TABLE "MeetingRequest" ADD COLUMN     "reply" VARCHAR(80);
